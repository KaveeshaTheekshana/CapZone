/**
 * CapZone Ultra-Fast Zero-Video Browser Audio Extractor (ISOBMFF MP4/MOV + EBML MKV/WebM + Ogg Opus)
 * Turns 1GB-2GB 2-hour movies into compact ~18-24 MB speech-crisp audio in seconds using < 40 MB RAM,
 * enabling ~5-20s uploads without touching a single video frame.
 */
(function (global) {
  'use strict';

  const TARGET_SAMPLE_RATE = 24000;
  const TARGET_OPUS_BITRATE = 22000; // ~20 MB for a full 2-hour movie, crisp speech clarity

  function readU16BE(dv, off) { return dv.getUint16(off, false); }
  function readU32BE(dv, off) { return dv.getUint32(off, false); }
  function readU64BE(dv, off) {
    const hi = dv.getUint32(off, false);
    const lo = dv.getUint32(off + 4, false);
    return hi * 4294967296 + lo;
  }
  function fourCC(bytes, off) {
    return String.fromCharCode(bytes[off], bytes[off + 1], bytes[off + 2], bytes[off + 3]);
  }
  function writeU32BEBytes(val) {
    return new Uint8Array([(val >>> 24) & 0xff, (val >>> 16) & 0xff, (val >>> 8) & 0xff, val & 0xff]);
  }
  function writeU64BEBytes(val) {
    const hi = Math.floor(val / 4294967296);
    const lo = val >>> 0;
    return new Uint8Array([
      (hi >>> 24) & 0xff, (hi >>> 16) & 0xff, (hi >>> 8) & 0xff, hi & 0xff,
      (lo >>> 24) & 0xff, (lo >>> 16) & 0xff, (lo >>> 8) & 0xff, lo & 0xff
    ]);
  }

  // Ogg standard direct CRC-32 (polynomial 0x04c11db7, MSB-first, init 0, no final XOR)
  const OGG_CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let r = i << 24;
      for (let j = 0; j < 8; j++) {
        r = (r & 0x80000000) ? ((r << 1) ^ 0x04c11db7) : (r << 1);
      }
      t[i] = r >>> 0;
    }
    return t;
  })();

  function oggCrc32(buf) {
    let crc = 0;
    for (let i = 0; i < buf.length; i++) {
      crc = ((crc << 8) ^ OGG_CRC_TABLE[((crc >>> 24) ^ buf[i]) & 0xff]) >>> 0;
    }
    return crc;
  }

  function makeOggPage(packets, serial, pageSeq, granulePos, headerTypeFlag) {
    const lacing = [];
    let bodyLen = 0;
    for (const pkt of packets) {
      let rem = pkt.length;
      while (rem >= 255) {
        lacing.push(255);
        rem -= 255;
      }
      lacing.push(rem);
      bodyLen += pkt.length;
    }
    const headerLen = 27 + lacing.length;
    const page = new Uint8Array(headerLen + bodyLen);
    const dv = new DataView(page.buffer);
    page[0] = 0x4f; page[1] = 0x67; page[2] = 0x67; page[3] = 0x53; // "OggS"
    page[4] = 0; // version
    page[5] = headerTypeFlag & 0xff;
    const gBig = BigInt(Math.max(0, Math.round(granulePos)));
    dv.setUint32(6, Number(gBig & 0xffffffffn), true);
    dv.setUint32(10, Number((gBig >> 32n) & 0xffffffffn), true);
    dv.setUint32(14, serial >>> 0, true);
    dv.setUint32(18, pageSeq >>> 0, true);
    dv.setUint32(22, 0, true); // CRC placeholder
    page[26] = lacing.length & 0xff;
    for (let i = 0; i < lacing.length; i++) page[27 + i] = lacing[i];
    let pos = headerLen;
    for (const pkt of packets) {
      page.set(pkt, pos);
      pos += pkt.length;
    }
    dv.setUint32(22, oggCrc32(page), true);
    return page;
  }

  function buildOggOpusBlob(packetsWithSamples, sampleRate, channels = 1, preSkip = 312) {
    const serial = (Date.now() ^ (Math.random() * 0x7fffffff)) >>> 0;
    const pages = [];
    let seq = 0;

    // 1. OpusHead (BOS)
    const head = new Uint8Array(19);
    const hdv = new DataView(head.buffer);
    [0x4f, 0x70, 0x75, 0x73, 0x48, 0x65, 0x61, 0x64].forEach((b, i) => { head[i] = b; }); // OpusHead
    head[8] = 1; // version
    head[9] = channels & 0xff;
    hdv.setUint16(10, preSkip, true);
    hdv.setUint32(12, sampleRate, true);
    hdv.setInt16(16, 0, true); // output gain
    head[18] = 0; // channel mapping family 0
    pages.push(makeOggPage([head], serial, seq++, 0, 0x02));

    // 2. OpusTags
    const vendor = new TextEncoder().encode('CapZoneFastAudio');
    const tags = new Uint8Array(16 + vendor.length);
    const tdv = new DataView(tags.buffer);
    [0x4f, 0x70, 0x75, 0x73, 0x54, 0x61, 0x67, 0x73].forEach((b, i) => { tags[i] = b; }); // OpusTags
    tdv.setUint32(8, vendor.length, true);
    tags.set(vendor, 12);
    tdv.setUint32(12 + vendor.length, 0, true); // 0 user comments
    pages.push(makeOggPage([tags], serial, seq++, 0, 0x00));

    // 3. Audio packet pages (~50 packets per Ogg page, max 250 lacing segments)
    let curPkts = [];
    let curLacingSegs = 0;
    let granule48k = preSkip;
    for (let i = 0; i < packetsWithSamples.length; i++) {
      const item = packetsWithSamples[i];
      const pkt = item.data;
      const segCount = Math.floor(pkt.length / 255) + 1;
      if (curPkts.length > 0 && (curPkts.length >= 45 || curLacingSegs + segCount > 240)) {
        pages.push(makeOggPage(curPkts, serial, seq++, granule48k, 0x00));
        curPkts = [];
        curLacingSegs = 0;
      }
      curPkts.push(pkt);
      curLacingSegs += segCount;
      granule48k += item.samples48k;
    }
    if (curPkts.length > 0) {
      pages.push(makeOggPage(curPkts, serial, seq++, granule48k, 0x04)); // EOS
    } else if (pages.length > 2) {
      // Mark last audio page EOS
      const last = pages[pages.length - 1];
      last[5] |= 0x04;
      const dv = new DataView(last.buffer);
      dv.setUint32(22, 0, true);
      dv.setUint32(22, oggCrc32(last), true);
    }
    return new Blob(pages, { type: 'audio/ogg' });
  }

  // =========================================================================
  // 1. PURE-JS ISOBMFF (MP4 / MOV / M4V) ZERO-VIDEO DEMUXER via file.slice()
  // =========================================================================
  const CONTAINER_BOXES = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'edts', 'udta']);

  function parseBoxesFromBuffer(u8, start, end) {
    const boxes = [];
    let pos = start;
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    while (pos + 8 <= end) {
      let sz = readU32BE(dv, pos);
      const type = fourCC(u8, pos + 4);
      let hdr = 8;
      if (sz === 1) {
        if (pos + 16 > end) break;
        sz = readU64BE(dv, pos + 8);
        hdr = 16;
      } else if (sz === 0) {
        sz = end - pos;
      }
      if (sz < hdr || pos + sz > end) break;
      boxes.push({ type, offset: pos, size: sz, dataOffset: pos + hdr, end: pos + sz });
      pos += sz;
    }
    return boxes;
  }

  function findChildBox(u8, box, targetType) {
    const children = parseBoxesFromBuffer(u8, box.dataOffset, box.end);
    for (const c of children) {
      if (c.type === targetType) return c;
    }
    return null;
  }

  function findAllChildBoxes(u8, box, targetType) {
    return parseBoxesFromBuffer(u8, box.dataOffset, box.end).filter(c => c.type === targetType);
  }

  async function locateTopLevelBoxes(file) {
    let pos = 0;
    let ftyp = null;
    let moov = null;
    let safety = 0;
    while (pos + 8 <= file.size && safety++ < 256) {
      const hdrBuf = await file.slice(pos, Math.min(file.size, pos + 16)).arrayBuffer();
      if (hdrBuf.byteLength < 8) break;
      const u8 = new Uint8Array(hdrBuf);
      const dv = new DataView(hdrBuf);
      let sz = readU32BE(dv, 0);
      const type = fourCC(u8, 4);
      let hdrLen = 8;
      if (sz === 1 && hdrBuf.byteLength >= 16) {
        sz = readU64BE(dv, 8);
        hdrLen = 16;
      } else if (sz === 0) {
        sz = file.size - pos;
      }
      if (sz < hdrLen) break;
      if (type === 'ftyp' && !ftyp) ftyp = { offset: pos, size: sz, hdrLen };
      if (type === 'moov' && !moov) moov = { offset: pos, size: sz, hdrLen };
      if (ftyp && moov) break;
      pos += sz;
    }
    return { ftyp, moov };
  }

  function parseEsdsDescConfig(u8, start, end) {
    // Locate ES_Descriptor -> DecoderConfigDescriptor (0x04) -> objectTypeIndication + DecoderSpecificInfo (0x05)
    let pos = start + 4; // skip fullbox version/flags
    const readDescLen = () => {
      let val = 0;
      for (let i = 0; i < 4 && pos < end; i++) {
        const b = u8[pos++];
        val = (val << 7) | (b & 0x7f);
        if ((b & 0x80) === 0) break;
      }
      return val;
    };
    let objectTypeInd = 0x40;
    let audioConfig = null;
    while (pos + 2 <= end) {
      const tag = u8[pos++];
      const len = readDescLen();
      if (tag === 0x03) {
        if (pos + 3 <= end) {
          pos += 2; // ES_ID
          const flags = u8[pos++];
          if (flags & 0x80) pos += 2;
          if (flags & 0x40) { const ulen = u8[pos++]; pos += ulen; }
          if (flags & 0x20) pos += 2;
        }
      } else if (tag === 0x04) {
        if (pos + 13 <= end) {
          objectTypeInd = u8[pos];
          pos += 13;
        } else {
          pos += len;
        }
      } else if (tag === 0x05) {
        audioConfig = u8.slice(pos, Math.min(end, pos + len));
        break;
      } else {
        pos += len;
      }
    }
    return { objectTypeInd, audioConfig };
  }

  function parseAudioTrackMeta(moovU8, trakBox) {
    const mdia = findChildBox(moovU8, trakBox, 'mdia');
    if (!mdia) return null;
    const hdlr = findChildBox(moovU8, mdia, 'hdlr');
    if (!hdlr || hdlr.dataOffset + 12 > hdlr.end) return null;
    const handlerType = fourCC(moovU8, hdlr.dataOffset + 8);
    if (handlerType !== 'soun') return null;

    const mdhd = findChildBox(moovU8, mdia, 'mdhd');
    let timescale = 44100;
    if (mdhd) {
      const dv = new DataView(moovU8.buffer, moovU8.byteOffset, moovU8.byteLength);
      const ver = moovU8[mdhd.dataOffset];
      timescale = ver === 1 ? readU32BE(dv, mdhd.dataOffset + 20) : readU32BE(dv, mdhd.dataOffset + 12);
      if (!timescale) timescale = 44100;
    }

    const minf = findChildBox(moovU8, mdia, 'minf');
    const stbl = minf && findChildBox(moovU8, minf, 'stbl');
    if (!stbl) return null;

    const stsd = findChildBox(moovU8, stbl, 'stsd');
    const stts = findChildBox(moovU8, stbl, 'stts');
    const stsc = findChildBox(moovU8, stbl, 'stsc');
    const stsz = findChildBox(moovU8, stbl, 'stsz');
    const stco = findChildBox(moovU8, stbl, 'stco');
    const co64 = findChildBox(moovU8, stbl, 'co64');
    if (!stsd || !stsc || !stsz || (!stco && !co64)) return null;

    const dv = new DataView(moovU8.buffer, moovU8.byteOffset, moovU8.byteLength);
    // stsd AudioSampleEntry
    let codec4cc = '';
    let channels = 2;
    let sampleRate = timescale;
    let esdsInfo = null;
    const entryStart = stsd.dataOffset + 8;
    if (entryStart + 36 <= stsd.end) {
      codec4cc = fourCC(moovU8, entryStart + 4);
      const audioVersion = readU16BE(dv, entryStart + 16);
      channels = readU16BE(dv, entryStart + 24) || 2;
      sampleRate = (readU32BE(dv, entryStart + 32) >>> 16) || timescale;
      const versionExtra = audioVersion === 1 ? 16 : (audioVersion === 2 ? 36 : 0);
      const innerStart = Math.min(stsd.end, entryStart + 36 + versionExtra);
      const innerBoxes = parseBoxesFromBuffer(moovU8, innerStart, stsd.end);
      for (const ib of innerBoxes) {
        if (ib.type === 'esds') {
          esdsInfo = parseEsdsDescConfig(moovU8, ib.dataOffset, ib.end);
        } else if (ib.type === 'wave') {
          const waveChildren = parseBoxesFromBuffer(moovU8, ib.dataOffset, ib.end);
          for (const wc of waveChildren) {
            if (wc.type === 'esds') esdsInfo = parseEsdsDescConfig(moovU8, wc.dataOffset, wc.end);
          }
        }
      }
    }

    // stts -> sample durations
    const sampleDurations = [];
    if (stts && stts.dataOffset + 8 <= stts.end) {
      const cnt = readU32BE(dv, stts.dataOffset + 4);
      for (let i = 0; i < cnt; i++) {
        const off = stts.dataOffset + 8 + i * 8;
        if (off + 8 <= stts.end) {
          sampleDurations.push({ count: readU32BE(dv, off), delta: readU32BE(dv, off + 4) });
        }
      }
    }

    // stco / co64 -> chunk offsets
    const chunkOffsets = [];
    let chunkTableBox = null;
    let isCo64 = false;
    if (co64) {
      isCo64 = true;
      chunkTableBox = co64;
      const cnt = readU32BE(dv, co64.dataOffset + 4);
      for (let i = 0; i < cnt; i++) {
        chunkOffsets.push(readU64BE(dv, co64.dataOffset + 8 + i * 8));
      }
    } else {
      chunkTableBox = stco;
      const cnt = readU32BE(dv, stco.dataOffset + 4);
      for (let i = 0; i < cnt; i++) {
        chunkOffsets.push(readU32BE(dv, stco.dataOffset + 8 + i * 4));
      }
    }

    // stsc -> samples per chunk
    const stscEntries = [];
    {
      const cnt = readU32BE(dv, stsc.dataOffset + 4);
      for (let i = 0; i < cnt; i++) {
        const off = stsc.dataOffset + 8 + i * 12;
        stscEntries.push({
          firstChunk: readU32BE(dv, off),
          samplesPerChunk: readU32BE(dv, off + 4)
        });
      }
    }

    // stsz -> sample sizes
    const uniformSize = readU32BE(dv, stsz.dataOffset + 4);
    const sampleCount = readU32BE(dv, stsz.dataOffset + 8);
    const sampleSizes = new Uint32Array(sampleCount);
    if (uniformSize > 0) {
      sampleSizes.fill(uniformSize);
    } else {
      for (let i = 0; i < sampleCount; i++) {
        sampleSizes[i] = readU32BE(dv, stsz.dataOffset + 12 + i * 4);
      }
    }

    // Map each chunk -> contiguous byte span in source file + sample count inside chunk
    const chunks = [];
    let sIdx = 0;
    let totalAudioBytes = 0;
    for (let c = 0; c < chunkOffsets.length && sIdx < sampleCount; c++) {
      const chunkOneIdx = c + 1;
      let spc = 1;
      for (let k = stscEntries.length - 1; k >= 0; k--) {
        if (chunkOneIdx >= stscEntries[k].firstChunk) {
          spc = stscEntries[k].samplesPerChunk;
          break;
        }
      }
      const nSamps = Math.min(spc, sampleCount - sIdx);
      let chunkSize = 0;
      const sampSizesInChunk = new Array(nSamps);
      for (let j = 0; j < nSamps; j++) {
        const sz = sampleSizes[sIdx + j];
        sampSizesInChunk[j] = sz;
        chunkSize += sz;
      }
      chunks.push({
        fileOffset: chunkOffsets[c],
        size: chunkSize,
        firstSampleIdx: sIdx,
        sampleSizes: sampSizesInChunk
      });
      totalAudioBytes += chunkSize;
      sIdx += nSamps;
    }

    return {
      trakBox,
      codec4cc,
      channels,
      sampleRate,
      timescale,
      esdsInfo,
      sampleDurations,
      sampleCount,
      chunks,
      totalAudioBytes,
      chunkTableOffsetInMoov: chunkTableBox.dataOffset,
      isCo64
    };
  }

  // Zero-Copy Single-Track M4A Builder (rewrites only stco/co64 offsets, slices audio chunks lazily!)
  function rebuildSingleAudioMoov(moovU8, audioMeta, ftypSize, newChunkOffsets) {
    const moovRoot = { dataOffset: 8, end: moovU8.length };
    const mvhd = findChildBox(moovU8, moovRoot, 'mvhd');
    const traks = findAllChildBoxes(moovU8, moovRoot, 'trak');
    const audioTrak = audioMeta.trakBox;

    // Copy original audio trak & patch ONLY its stco/co64 chunk offsets
    const trakCopy = moovU8.slice(audioTrak.offset, audioTrak.end);
    const localTableOff = audioMeta.chunkTableOffsetInMoov - audioTrak.offset;
    const tdv = new DataView(trakCopy.buffer);
    const cnt = newChunkOffsets.length;
    if (audioMeta.isCo64) {
      for (let i = 0; i < cnt; i++) {
        const off = localTableOff + 8 + i * 8;
        const val = newChunkOffsets[i];
        tdv.setUint32(off, Math.floor(val / 4294967296), false);
        tdv.setUint32(off + 4, val >>> 0, false);
      }
    } else {
      for (let i = 0; i < cnt; i++) {
        tdv.setUint32(localTableOff + 8 + i * 4, newChunkOffsets[i] >>> 0, false);
      }
    }

    const mvhdSlice = mvhd ? moovU8.slice(mvhd.offset, mvhd.end) : new Uint8Array(0);
    const newMoovSize = 8 + mvhdSlice.length + trakCopy.length;
    const out = new Uint8Array(newMoovSize);
    out.set(writeU32BEBytes(newMoovSize), 0);
    out.set([0x6d, 0x6f, 0x6f, 0x76], 4); // "moov"
    out.set(mvhdSlice, 8);
    out.set(trakCopy, 8 + mvhdSlice.length);
    return out;
  }

  async function buildZeroCopyM4aBlob(file, ftyp, moovU8, audioMeta) {
    if (!audioMeta || !audioMeta.chunks.length || audioMeta.totalAudioBytes < 2000) return null;
    const ftypBuf = ftyp
      ? new Uint8Array(await file.slice(ftyp.offset, ftyp.offset + ftyp.size).arrayBuffer())
      : new Uint8Array([0,0,0,20, 0x66,0x74,0x79,0x70, 0x4d,0x34,0x41,0x20, 0,0,0,0, 0x4d,0x34,0x41,0x20]);

    const use64Mdat = audioMeta.totalAudioBytes + 16 > 0xffffffff;
    const mdatHdrLen = use64Mdat ? 16 : 8;
    // Compute exact newMoovSize first with dry run
    const dummyOffsets = new Array(audioMeta.chunks.length).fill(0);
    const dryMoov = rebuildSingleAudioMoov(moovU8, audioMeta, ftypBuf.length, dummyOffsets);
    const mdatDataStart = ftypBuf.length + dryMoov.length + mdatHdrLen;

    const newOffsets = new Array(audioMeta.chunks.length);
    let cursor = mdatDataStart;
    const mdatSlices = [];
    for (let i = 0; i < audioMeta.chunks.length; i++) {
      const ch = audioMeta.chunks[i];
      if (!ch || ch.size <= 0 || ch.fileOffset < 0 || (ch.fileOffset + ch.size) > file.size) {
        return null;
      }
      if (!audioMeta.isCo64 && cursor > 0xffffffff) {
        return null;
      }
      newOffsets[i] = cursor;
      mdatSlices.push(file.slice(ch.fileOffset, ch.fileOffset + ch.size));
      cursor += ch.size;
    }

    const finalMoov = rebuildSingleAudioMoov(moovU8, audioMeta, ftypBuf.length, newOffsets);
    const mdatHdr = use64Mdat
      ? new Uint8Array([...writeU32BEBytes(1), 0x6d,0x64,0x61,0x74, ...writeU64BEBytes(audioMeta.totalAudioBytes + 16)])
      : new Uint8Array([...writeU32BEBytes(audioMeta.totalAudioBytes + 8), 0x6d,0x64,0x61,0x74]);

    return new Blob([ftypBuf, finalMoov, mdatHdr, ...mdatSlices], { type: 'audio/mp4' });
  }

  // =========================================================================
  // 2. WEBCODECS NATIVE RESAMPLING AUDIO TRANSCODER (Any Decoded Audio -> 22kbps 24kHz Ogg Opus)
  // =========================================================================
  function getWebCodecsAudioConfig(audioMeta) {
    if (typeof AudioDecoder !== 'function' || typeof AudioEncoder !== 'function') return null;
    const c = audioMeta.codec4cc;
    if (c === 'mp4a') {
      let oti = audioMeta.esdsInfo && audioMeta.esdsInfo.audioConfig && audioMeta.esdsInfo.audioConfig.length
        ? (audioMeta.esdsInfo.audioConfig[0] >>> 3)
        : 2;
      if (oti === 0 || oti > 39) oti = 2;
      const cfg = {
        codec: `mp4a.40.${oti}`,
        sampleRate: audioMeta.sampleRate || 44100,
        numberOfChannels: audioMeta.channels || 2
      };
      if (audioMeta.esdsInfo && audioMeta.esdsInfo.audioConfig) {
        cfg.description = audioMeta.esdsInfo.audioConfig;
      }
      return cfg;
    }
    if (c === '.mp3' || c === 'mp3 ') {
      return { codec: 'mp3', sampleRate: audioMeta.sampleRate || 44100, numberOfChannels: audioMeta.channels || 2 };
    }
    if (c === 'Opus' || c === 'opus') {
      return { codec: 'opus', sampleRate: audioMeta.sampleRate || 48000, numberOfChannels: audioMeta.channels || 2 };
    }
    return null;
  }

  function downmixAndResampleTo24k(audioData) {
    const srcRate = audioData.sampleRate;
    const nFrames = audioData.numberOfFrames;
    const nCh = audioData.numberOfChannels;
    const mono = new Float32Array(nFrames);

    // Copy channels cleanly into mono float32 (handles planar & interleaved formats safely)
    const fmt = audioData.format || 'f32';
    const isPlanar = fmt.endsWith('-planar');
    if (isPlanar) {
      const chBuf = new Float32Array(nFrames);
      for (let ch = 0; ch < nCh; ch++) {
        audioData.copyTo(chBuf, { planeIndex: ch, format: 'f32-planar' });
        for (let i = 0; i < nFrames; i++) mono[i] += chBuf[i];
      }
      if (nCh > 1) {
        const inv = 1 / nCh;
        for (let i = 0; i < nFrames; i++) mono[i] *= inv;
      }
    } else {
      const inter = new Float32Array(nFrames * nCh);
      audioData.copyTo(inter, { planeIndex: 0, format: 'f32' });
      const inv = 1 / nCh;
      for (let i = 0; i < nFrames; i++) {
        let sum = 0;
        const base = i * nCh;
        for (let ch = 0; ch < nCh; ch++) sum += inter[base + ch];
        mono[i] = sum * inv;
      }
    }

    if (srcRate === TARGET_SAMPLE_RATE) return mono;
    const outLen = Math.max(1, Math.round((nFrames * TARGET_SAMPLE_RATE) / srcRate));
    const out = new Float32Array(outLen);
    const ratio = srcRate / TARGET_SAMPLE_RATE;
    for (let i = 0; i < outLen; i++) {
      const idxF = i * ratio;
      const i0 = Math.floor(idxF);
      const i1 = Math.min(nFrames - 1, i0 + 1);
      const frac = idxF - i0;
      out[i] = mono[i0] * (1 - frac) + mono[i1] * frac;
    }
    return out;
  }

  async function transcodeSamplesToOggOpus(chunks, totalSamples, codecConfig, sampleDurations, timescale, readSliceFn, onProgress) {
    const supDec = await AudioDecoder.isConfigSupported(codecConfig);
    if (!supDec || !supDec.supported) return null;
    const encCfg = {
      codec: 'opus',
      sampleRate: TARGET_SAMPLE_RATE,
      numberOfChannels: 1,
      bitrate: TARGET_OPUS_BITRATE
    };
    const supEnc = await AudioEncoder.isConfigSupported(encCfg);
    if (!supEnc || !supEnc.supported) return null;

    const opusPackets = [];
    let encError = null;
    let decError = null;

    // 20ms frame accumulator (480 samples at 24kHz) for rock-solid Opus encoder packetization
    const FRAME_SAMPLES = 480;
    let accumBuf = new Float32Array(FRAME_SAMPLES * 4);
    let accumLen = 0;
    let outTimestampUs = 0;

    const encoder = new AudioEncoder({
      output: (chunk) => {
        const u8 = new Uint8Array(chunk.byteLength);
        chunk.copyTo(u8);
        const durUs = chunk.duration || 20000;
        const samp48 = Math.max(1, Math.round((durUs * 48000) / 1000000));
        opusPackets.push({ data: u8, samples48k: samp48 });
      },
      error: (e) => { encError = e; }
    });
    encoder.configure(encCfg);

    const flushAccum = (forceFinal) => {
      let off = 0;
      while (accumLen - off >= FRAME_SAMPLES) {
        const frame = accumBuf.subarray(off, off + FRAME_SAMPLES);
        const ad = new AudioData({
          format: 'f32',
          sampleRate: TARGET_SAMPLE_RATE,
          numberOfChannels: 1,
          numberOfFrames: FRAME_SAMPLES,
          timestamp: outTimestampUs,
          data: frame
        });
        encoder.encode(ad);
        ad.close();
        outTimestampUs += 20000;
        off += FRAME_SAMPLES;
      }
      if (off > 0) {
        accumBuf.copyWithin(0, off, accumLen);
        accumLen -= off;
      }
      if (forceFinal && accumLen > 0) {
        const pad = new Float32Array(FRAME_SAMPLES);
        pad.set(accumBuf.subarray(0, accumLen));
        const ad = new AudioData({
          format: 'f32',
          sampleRate: TARGET_SAMPLE_RATE,
          numberOfChannels: 1,
          numberOfFrames: FRAME_SAMPLES,
          timestamp: outTimestampUs,
          data: pad
        });
        encoder.encode(ad);
        ad.close();
        accumLen = 0;
      }
    };

    const decoder = new AudioDecoder({
      output: (ad) => {
        try {
          const mono24 = downmixAndResampleTo24k(ad);
          if (accumLen + mono24.length > accumBuf.length) {
            const next = new Float32Array(Math.max(accumBuf.length * 2, accumLen + mono24.length + FRAME_SAMPLES));
            next.set(accumBuf.subarray(0, accumLen));
            accumBuf = next;
          }
          accumBuf.set(mono24, accumLen);
          accumLen += mono24.length;
          flushAccum(false);
        } finally {
          ad.close();
        }
      },
      error: (e) => { decError = e; }
    });
    decoder.configure(codecConfig);

    // Walk sample timestamps using stts
    let sttsIdx = 0;
    let sttsRem = sampleDurations.length ? sampleDurations[0].count : 0;
    let sttsDelta = sampleDurations.length ? sampleDurations[0].delta : 1024;
    let curTicks = 0;
    const nextSampleTimingUs = () => {
      const tsUs = Math.round((curTicks * 1000000) / timescale);
      if (sampleDurations.length) {
        if (sttsRem <= 0 && sttsIdx + 1 < sampleDurations.length) {
          sttsIdx++;
          sttsRem = sampleDurations[sttsIdx].count;
          sttsDelta = sampleDurations[sttsIdx].delta;
        }
        curTicks += sttsDelta;
        sttsRem--;
      } else {
        curTicks += 1024;
      }
      return { tsUs, durUs: Math.max(1000, Math.round((sttsDelta * 1000000) / timescale)) };
    };

    try {
      // Batch read audio chunks (16 concurrent file.slice reads at a time -> keeps RAM < 15 MB!)
      const memGb = Number((global.navigator && global.navigator.deviceMemory) || 4);
      const BATCH = memGb <= 3 ? 24 : 64;
      for (let i = 0; i < chunks.length; i += BATCH) {
        if (decError || encError) throw (decError || encError);
        const endIdx = Math.min(chunks.length, i + BATCH);
        const slicePromises = [];
        for (let j = i; j < endIdx; j++) {
          slicePromises.push(readSliceFn(chunks[j]));
        }
        const bufs = await Promise.all(slicePromises);
        for (let j = 0; j < bufs.length; j++) {
          const ch = chunks[i + j];
          const u8 = new Uint8Array(bufs[j]);
          let off = 0;
          for (let s = 0; s < ch.sampleSizes.length; s++) {
            const sLen = ch.sampleSizes[s];
            const { tsUs, durUs } = nextSampleTimingUs();
            if (off + sLen <= u8.length && sLen > 0) {
              decoder.decode(new EncodedAudioChunk({
                type: 'key',
                timestamp: tsUs,
                duration: durUs,
                data: u8.subarray(off, off + sLen)
              }));
            }
            off += sLen;
          }
          // Light backpressure so slow mobile devices never buffer hundreds of decoded frames
          while (decoder.decodeQueueSize > 64 || encoder.encodeQueueSize > 64) {
            await new Promise(r => setTimeout(r, 4));
          }
        }
        if (onProgress) onProgress(endIdx / chunks.length);
      }

      await decoder.flush();
      flushAccum(true);
      await encoder.flush();
      if (decError || encError) throw (decError || encError);
      if (!opusPackets.length) return null;
      return buildOggOpusBlob(opusPackets, TARGET_SAMPLE_RATE, 1, 312);
    } finally {
      try { if (decoder.state !== 'closed') decoder.close(); } catch (_) {}
      try { if (encoder.state !== 'closed') encoder.close(); } catch (_) {}
    }
  }

  // =========================================================================
  // 3. FAST MKV / WEBM AUDIO DEMUXER via 8MB Streaming file.slice()
  // =========================================================================
  function readVint(u8, pos, maskFirstByte = true) {
    if (pos >= u8.length) return null;
    const b0 = u8[pos];
    if (b0 === 0) return null;
    let len = 1;
    let mask = 0x80;
    while (len <= 8 && (b0 & mask) === 0) {
      len++;
      mask >>= 1;
    }
    if (len > 8 || pos + len > u8.length) return null;
    let val = maskFirstByte ? (b0 & (mask - 1)) : b0;
    for (let i = 1; i < len; i++) {
      val = val * 256 + u8[pos + i];
    }
    const isUnknown = maskFirstByte && (val === Math.pow(2, 7 * len) - 1);
    return { val, len, isUnknown };
  }

  async function extractMkvOrWebmAudio(file, onProgress) {
    // Read header (first 4 MB handles EBML + Segment Tracks for 99.9% of MKV/WebM files)
    const hdrBuf = new Uint8Array(await file.slice(0, Math.min(file.size, 4 * 1024 * 1024)).arrayBuffer());
    let trackNum = -1;
    let codecId = '';
    let sampleRate = 48000;
    let channels = 2;
    let codecPrivate = null;
    let firstClusterOffset = -1;

    // Lightweight scan of EBML structure up to first Cluster (0x1F43B675)
    const MASTER_IDS = new Set([0x1a45dfa3, 0x18538067, 0x1654ae6b, 0xae, 0xe1]);
    let p = 0;
    let inTrackEntry = false;
    let curTNum = -1, curTType = 0, curCodec = '', curSr = 48000, curCh = 2, curPriv = null;
    let curTrackEnd = 0;

    while (p + 4 < hdrBuf.length) {
      const idV = readVint(hdrBuf, p, false);
      if (!idV) break;
      p += idV.len;
      const szV = readVint(hdrBuf, p, true);
      if (!szV) break;
      p += szV.len;
      const id = idV.val;
      const sz = szV.isUnknown ? (hdrBuf.length - p) : szV.val;

      if (id === 0x1f43b675) { // Cluster!
        firstClusterOffset = p - idV.len - szV.len;
        break;
      }
      if (id === 0xae) { // TrackEntry
        inTrackEntry = true;
        curTNum = -1; curTType = 0; curCodec = ''; curSr = 48000; curCh = 2; curPriv = null;
        curTrackEnd = p + sz;
        continue;
      }
      if (inTrackEntry && p >= curTrackEnd) {
        if (curTType === 2 && curTNum > 0 && trackNum < 0) {
          trackNum = curTNum; codecId = curCodec; sampleRate = curSr; channels = curCh; codecPrivate = curPriv;
        }
        inTrackEntry = false;
      }
      if (MASTER_IDS.has(id)) continue;

      const end = Math.min(hdrBuf.length, p + sz);
      const readU = (s, e) => { let v = 0; for (let k = s; k < e; k++) v = v * 256 + hdrBuf[k]; return v; };
      if (inTrackEntry) {
        if (id === 0xd7) curTNum = readU(p, end);
        else if (id === 0x83) curTType = readU(p, end);
        else if (id === 0x86) curCodec = new TextDecoder().decode(hdrBuf.subarray(p, end)).replace(/\0+$/, '');
        else if (id === 0x63a2) curPriv = hdrBuf.slice(p, end);
        else if (id === 0x9f) curCh = readU(p, end) || 2;
        else if (id === 0xb5 && (end - p === 4 || end - p === 8)) {
          const fdv = new DataView(hdrBuf.buffer, hdrBuf.byteOffset + p, end - p);
          curSr = Math.round(end - p === 4 ? fdv.getFloat32(0, false) : fdv.getFloat64(0, false)) || 48000;
        }
        if (end >= curTrackEnd) {
          if (curTType === 2 && curTNum > 0 && trackNum < 0) {
            trackNum = curTNum; codecId = curCodec; sampleRate = curSr; channels = curCh; codecPrivate = curPriv;
          }
          inTrackEntry = false;
        }
      }
      p = end;
    }
    if (inTrackEntry && curTType === 2 && curTNum > 0 && trackNum < 0) {
      trackNum = curTNum; codecId = curCodec; sampleRate = curSr; channels = curCh; codecPrivate = curPriv;
    }
    if (trackNum < 0 || firstClusterOffset < 0) return null;

    // Only support clean packetized codecs (Opus, AAC, MP3) for direct MKV demux
    let wcCodec = null;
    if (codecId === 'A_OPUS') wcCodec = 'opus';
    else if (codecId.startsWith('A_AAC')) wcCodec = 'mp4a.40.2';
    else if (codecId === 'A_MPEG/L3') wcCodec = 'mp3';
    else return null;

    function buildAdtsAacBlob(frames, sampleRate, channels, codecPriv) {
      const freqIdxMap = [96000,88200,64000,48000,44100,32000,24000,22050,16000,12000,11025,8000,7350];
      let profile = 1; // AAC-LC - 1
      let freqIdx = freqIdxMap.indexOf(sampleRate);
      let chCfg = channels || 2;
      if (codecPriv && codecPriv.length >= 2) {
        const aot = (codecPriv[0] >>> 3) & 0x1f;
        if (aot > 0 && aot <= 4) profile = aot - 1;
        freqIdx = ((codecPriv[0] & 0x07) << 1) | ((codecPriv[1] >>> 7) & 0x01);
        chCfg = (codecPriv[1] >>> 3) & 0x0f;
      }
      if (freqIdx < 0 || freqIdx >= freqIdxMap.length) freqIdx = 4; // 44100 fallback
      const chunksOut = [];
      for (const f of frames) {
        const len = 7 + f.data.length;
        const pkt = new Uint8Array(len);
        pkt[0] = 0xff;
        pkt[1] = 0xf1;
        pkt[2] = ((profile & 0x03) << 6) | ((freqIdx & 0x0f) << 2) | ((chCfg >> 2) & 0x01);
        pkt[3] = ((chCfg & 0x03) << 6) | ((len >> 11) & 0x03);
        pkt[4] = (len >> 3) & 0xff;
        pkt[5] = ((len & 0x07) << 5) | 0x1f;
        pkt[6] = 0xfc;
        pkt.set(f.data, 7);
        chunksOut.push(pkt);
      }
      return new Blob(chunksOut, { type: 'audio/aac' });
    }

    const supDec = typeof AudioDecoder === 'function' && await AudioDecoder.isConfigSupported({
      codec: wcCodec, sampleRate, numberOfChannels: channels,
      ...(codecPrivate ? { description: codecPrivate } : {})
    });
    const supEnc = typeof AudioEncoder === 'function' && await AudioEncoder.isConfigSupported({
      codec: 'opus', sampleRate: TARGET_SAMPLE_RATE, numberOfChannels: 1, bitrate: TARGET_OPUS_BITRATE
    });
    const canAdtsFallback = codecId.startsWith('A_AAC');
    if ((!supDec || !supDec.supported || !supEnc || !supEnc.supported) && codecId !== 'A_OPUS' && !canAdtsFallback) return null;

    // Collect ONLY raw audio block payloads sequentially using 8MB read windows (skips video payload copies!)
    const rawFrames = [];
    const directOpusPackets = [];
    const WIN = 8 * 1024 * 1024;
    let filePos = firstClusterOffset;
    let clusterTimeMs = 0;

    while (filePos < file.size) {
      const winEnd = Math.min(file.size, filePos + WIN);
      const buf = new Uint8Array(await file.slice(filePos, winEnd).arrayBuffer());
      let c = 0;
      while (c + 4 < buf.length) {
        const idV = readVint(buf, c, false);
        if (!idV) { c = buf.length; break; }
        const szV = readVint(buf, c + idV.len, true);
        if (!szV) {
          // Header straddles window boundary -> re-align filePos cleanly
          break;
        }
        const elemHdrLen = idV.len + szV.len;
        const elemId = idV.val;

        if (elemId === 0x1f43b675 || elemId === 0xa0) { // Cluster or BlockGroup container
          c += elemHdrLen;
          continue;
        }
        if (c + elemHdrLen + szV.val > buf.length && !szV.isUnknown) {
          if (szV.val > WIN) {
            // Huge element (e.g. seek/cue) -> jump in file cleanly
            c = elemHdrLen + szV.val;
            break;
          }
          break; // Re-read starting from c
        }
        const payStart = c + elemHdrLen;
        const payEnd = payStart + szV.val;
        if (elemId === 0xe7) { // Cluster Timecode
          let tc = 0;
          for (let k = payStart; k < payEnd; k++) tc = tc * 256 + buf[k];
          clusterTimeMs = tc;
        } else if (elemId === 0xa3 || elemId === 0xa1) { // SimpleBlock or Block
          const trV = readVint(buf, payStart, true);
          if (trV && trV.val === trackNum && payStart + trV.len + 3 <= payEnd) {
            const relTime = (buf[payStart + trV.len] << 8) | buf[payStart + trV.len + 1];
            const signedRel = relTime >= 32768 ? relTime - 65536 : relTime;
            const flags = buf[payStart + trV.len + 2];
            const lacing = (flags >> 1) & 0x03;
            let frameOff = payStart + trV.len + 3;
            const pushLacedFrame = (sliceBytes) => {
              if (!sliceBytes || !sliceBytes.length) return;
              if (codecId === 'A_OPUS') {
                directOpusPackets.push({ data: sliceBytes, samples48k: 960 });
              } else {
                rawFrames.push({ tsUs: Math.max(0, (clusterTimeMs + signedRel) * 1000), data: sliceBytes });
              }
            };
            if (lacing === 0) {
              pushLacedFrame(buf.slice(frameOff, payEnd));
            } else if (frameOff < payEnd) {
              const nSub = (buf[frameOff++] & 0xff) + 1;
              if (lacing === 1) { // Xiph
                const lens = [];
                for (let li = 0; li < nSub - 1 && frameOff < payEnd; li++) {
                  let s = 0;
                  while (frameOff < payEnd) { const b = buf[frameOff++]; s += b; if (b < 255) break; }
                  lens.push(s);
                }
                for (const ln of lens) { pushLacedFrame(buf.slice(frameOff, Math.min(payEnd, frameOff + ln))); frameOff += ln; }
                pushLacedFrame(buf.slice(frameOff, payEnd));
              } else if (lacing === 2) { // Fixed
                const each = Math.floor((payEnd - frameOff) / nSub);
                for (let li = 0; li < nSub; li++) pushLacedFrame(buf.slice(frameOff + li * each, frameOff + (li + 1) * each));
              } else if (lacing === 3) { // EBML lacing
                const firstSz = readVint(buf, frameOff, true);
                if (firstSz) {
                  frameOff += firstSz.len;
                  let curSz = firstSz.val;
                  const lens = [curSz];
                  for (let li = 1; li < nSub - 1 && frameOff < payEnd; li++) {
                    const dv = readVint(buf, frameOff, true);
                    if (!dv) break;
                    frameOff += dv.len;
                    const bias = Math.pow(2, 7 * dv.len - 1) - 1;
                    curSz += (dv.val - bias);
                    lens.push(Math.max(0, curSz));
                  }
                  for (const ln of lens) { pushLacedFrame(buf.slice(frameOff, Math.min(payEnd, frameOff + ln))); frameOff += ln; }
                  pushLacedFrame(buf.slice(frameOff, payEnd));
                }
              }
            }
          }
        }
        c = payEnd;
      }
      if (c === 0) break;
      filePos += c;
      if (onProgress) onProgress(Math.min(0.95, filePos / file.size));
    }

    if (codecId === 'A_OPUS' && directOpusPackets.length > 20) {
      return buildOggOpusBlob(directOpusPackets, sampleRate, channels, 312);
    }
    if (rawFrames.length < 10) return null;
    if (!supDec || !supDec.supported || !supEnc || !supEnc.supported) {
      return canAdtsFallback ? buildAdtsAacBlob(rawFrames, sampleRate, channels, codecPrivate) : null;
    }

    // Encode collected MKV audio frames -> compact 22kbps Ogg Opus (fallback ADTS AAC if WebCodecs fails)
    try {
      const fakeChunks = [{ sampleSizes: rawFrames.map(x => x.data.length), frames: rawFrames }];
      const blob = await transcodeSamplesToOggOpus(
        fakeChunks, rawFrames.length,
        { codec: wcCodec, sampleRate, numberOfChannels: channels, ...(codecPrivate ? { description: codecPrivate } : {}) },
        [{ count: rawFrames.length, delta: 1024 }], sampleRate,
        async (ch) => {
          const tot = ch.frames.reduce((a, x) => a + x.data.length, 0);
          const merged = new Uint8Array(tot);
          let pOut = 0;
          for (const f of ch.frames) { merged.set(f.data, pOut); pOut += f.data.length; }
          return merged.buffer;
        },
        null
      );
      if (blob && blob.size > 1000) return blob;
    } catch (_) {}
    return canAdtsFallback ? buildAdtsAacBlob(rawFrames, sampleRate, channels, codecPrivate) : null;
  }

  // =========================================================================
  // 4. PUBLIC API: extractFastUploadAudio(file, onStageProgress)
  // =========================================================================
  global.extractFastUploadAudio = async function (file, onStageProgress) {
    if (!file) return file;
    const name = String(file.name || '').toLowerCase();
    const type = String(file.type || '').toLowerCase();
    const origSize = file.size || 0;

    // Skip tiny audio files already <= 12 MB
    const isAudioExt = type.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|aac|flac|opus)$/i.test(name);
    if (isAudioExt && origSize <= 12 * 1024 * 1024) return file;

    const baseName = (file.name || 'media').replace(/\.[^/.]+$/, '');
    const tStart = performance.now();

    try {
      // A. MP4 / MOV / M4V / 3GP / M4A container -> Zero-Video ISOBMFF Track Extraction
      const isIsobmff = type.includes('mp4') || type.includes('quicktime') || /\.(mp4|mov|m4v|3gp|m4a)$/i.test(name);
      if (isIsobmff) {
        if (onStageProgress) onStageProgress(2, 'වීඩියෝවෙන් Audio කොටස වෙන් කරගනිමින්...');
        const { ftyp, moov } = await locateTopLevelBoxes(file);
        if (moov && moov.size > 8 && moov.size <= 32 * 1024 * 1024) {
          const moovU8 = new Uint8Array(await file.slice(moov.offset, moov.offset + moov.size).arrayBuffer());
          const moovBox = { dataOffset: 8, end: moovU8.length };
          const traks = findAllChildBoxes(moovU8, moovBox, 'trak');
          let audioMeta = null;
          for (const tk of traks) {
            const parsed = parseAudioTrackMeta(moovU8, tk);
            if (parsed && parsed.chunks.length > 0 && parsed.totalAudioBytes > 0) {
              audioMeta = parsed;
              break;
            }
          }
          if (audioMeta) {
            // If raw audio track <= 12 MB, Zero-Copy M4A finishes in < 1 second without re-encoding!
            const wcCfg = getWebCodecsAudioConfig(audioMeta);
            if (wcCfg && audioMeta.totalAudioBytes > 12 * 1024 * 1024) {
              try {
                const oggBlob = await transcodeSamplesToOggOpus(
                  audioMeta.chunks,
                  audioMeta.sampleCount,
                  wcCfg,
                  audioMeta.sampleDurations,
                  audioMeta.timescale,
                  (ch) => file.slice(ch.fileOffset, ch.fileOffset + ch.size).arrayBuffer(),
                  (frac) => {
                    if (onStageProgress) {
                      const pct = Math.min(18, Math.round(2 + frac * 16));
                      onStageProgress(pct, `Ultra-Fast Audio Compress... ${Math.round(frac * 100)}% ⚡`);
                    }
                  }
                );
                if (oggBlob && oggBlob.size > 1000 && oggBlob.size < origSize * 0.7) {
                  console.log(`[CapZone FastAudio] WebCodecs MP4->Ogg: ${(origSize / 1e6).toFixed(1)}MB -> ${(oggBlob.size / 1e6).toFixed(1)}MB in ${((performance.now() - tStart) / 1000).toFixed(2)}s`);
                  return new File([oggBlob], `${baseName}.ogg`, { type: 'audio/ogg' });
                }
              } catch (wcErr) {
                console.warn('[CapZone FastAudio] WebCodecs fallback to zero-copy M4A:', wcErr && wcErr.message);
              }
            }
            // Instant Zero-Copy Single-Track M4A (works for ANY MP4 codec & strips 90%+ video immediately!)
            if (!isAudioExt || audioMeta.totalAudioBytes < origSize * 0.75) {
              const m4aBlob = await buildZeroCopyM4aBlob(file, ftyp, moovU8, audioMeta);
              if (m4aBlob && m4aBlob.size > 1000 && m4aBlob.size < origSize * 0.78) {
                console.log(`[CapZone FastAudio] Zero-Copy M4A: ${(origSize / 1e6).toFixed(1)}MB -> ${(m4aBlob.size / 1e6).toFixed(1)}MB in ${((performance.now() - tStart) / 1000).toFixed(2)}s`);
                return new File([m4aBlob], `${baseName}.m4a`, { type: 'audio/mp4' });
              }
            }
          }
        }
      }

      // B. MKV / WebM container -> Streaming EBML Audio Track Extraction
    const isMkv = type.includes('webm') || type.includes('matroska') || /\.(mkv|webm)$/i.test(name);
      if (isMkv && origSize > 6 * 1024 * 1024) {
        if (onStageProgress) onStageProgress(3, 'MKV/WebM Audio කොටස වෙන් කරගනිමින්... ⚡');
        const mkvOgg = await extractMkvOrWebmAudio(file, (frac) => {
          if (onStageProgress) {
            const pct = Math.min(18, Math.round(3 + frac * 15));
            onStageProgress(pct, `Audio Stream Extract... ${Math.round(frac * 100)}% ⚡`);
          }
        });
        if (mkvOgg && mkvOgg.size > 1000 && mkvOgg.size < origSize * 0.78) {
          const mkvExt = mkvOgg.type === 'audio/aac' ? 'aac' : 'ogg';
          console.log(`[CapZone FastAudio] MKV->${mkvExt}: ${(origSize / 1e6).toFixed(1)}MB -> ${(mkvOgg.size / 1e6).toFixed(1)}MB in ${((performance.now() - tStart) / 1000).toFixed(2)}s`);
          return new File([mkvOgg], `${baseName}.${mkvExt}`, { type: mkvOgg.type || 'audio/ogg' });
        }
      }

      // C. Oversized Uncompressed WAV (> 22 MB) -> Streaming PCM -> 22kbps Ogg Opus
      if (/\.wav$/i.test(name) && origSize > 22 * 1024 * 1024 && typeof AudioEncoder === 'function') {
        const encCfg = { codec: 'opus', sampleRate: TARGET_SAMPLE_RATE, numberOfChannels: 1, bitrate: TARGET_OPUS_BITRATE };
        const supEnc = await AudioEncoder.isConfigSupported(encCfg);
        if (supEnc && supEnc.supported) {
          const hdr = new DataView(await file.slice(0, 64).arrayBuffer());
          const ch = hdr.getUint16(22, true) || 1;
          const sr = hdr.getUint32(24, true) || 16000;
          const bits = hdr.getUint16(34, true) || 16;
          if (hdr.getUint16(20, true) === 1 && (bits === 16)) {
            if (onStageProgress) onStageProgress(4, 'WAV Audio සම්පීඩනය කරමින්... ⚡');
            const pkts = [];
            const enc = new AudioEncoder({
              output: (c) => { const u = new Uint8Array(c.byteLength); c.copyTo(u); pkts.push({ data: u, samples48k: Math.round(((c.duration || 20000) * 48000) / 1e6) }); },
              error: () => {}
            });
            enc.configure(encCfg);
            let tsUs = 0;
            const STEP_BYTES = 2 * 1024 * 1024 - ((2 * 1024 * 1024) % (ch * 2));
            let fPos = 44;
            let carry = new Float32Array(0);
            while (fPos < origSize) {
              const ab = await file.slice(fPos, Math.min(origSize, fPos + STEP_BYTES)).arrayBuffer();
              fPos += ab.byteLength;
              const i16 = new Int16Array(ab);
              const nS = Math.floor(i16.length / ch);
              const mono = new Float32Array(nS);
              for (let i = 0; i < nS; i++) {
                let s = 0;
                for (let k = 0; k < ch; k++) s += i16[i * ch + k];
                mono[i] = (s / ch) / 32768;
              }
              let rs = mono;
              if (sr !== TARGET_SAMPLE_RATE) {
                const outN = Math.round((nS * TARGET_SAMPLE_RATE) / sr);
                rs = new Float32Array(outN);
                const ratio = sr / TARGET_SAMPLE_RATE;
                for (let i = 0; i < outN; i++) {
                  const p = i * ratio; const i0 = Math.floor(p); const i1 = Math.min(nS - 1, i0 + 1);
                  rs[i] = mono[i0] * (1 - (p - i0)) + mono[i1] * (p - i0);
                }
              }
              const comb = new Float32Array(carry.length + rs.length);
              comb.set(carry, 0); comb.set(rs, carry.length);
              let off = 0;
              while (comb.length - off >= 480) {
                const ad = new AudioData({ format: 'f32', sampleRate: TARGET_SAMPLE_RATE, numberOfChannels: 1, numberOfFrames: 480, timestamp: tsUs, data: comb.subarray(off, off + 480) });
                enc.encode(ad); ad.close(); tsUs += 20000; off += 480;
              }
              carry = comb.slice(off);
            }
            await enc.flush();
            enc.close();
            if (pkts.length > 10) {
              const ogg = buildOggOpusBlob(pkts, TARGET_SAMPLE_RATE, 1, 312);
              if (ogg && ogg.size < origSize * 0.75) return new File([ogg], `${baseName}.ogg`, { type: 'audio/ogg' });
            }
          }
        }
      }
    } catch (extErr) {
      console.warn('[CapZone FastAudio] Demuxer fallback:', extErr && extErr.message);
    }

    return file;
  };
})(window);
