#!/usr/bin/env python3
"""Remove location and other embedded metadata from JPEG and PNG files, in place.

Lossless: image data is copied byte for byte. Only metadata segments are dropped:
  JPEG: Exif and XMP (APP1), Photoshop/IPTC (APP13), comments. JFIF, ICC colour
        profiles and the Adobe colour marker stay. A non-default EXIF orientation is
        kept as a minimal EXIF block so images still display upright.
  PNG:  eXIf, tEXt, iTXt, zTXt and tIME chunks.
Usage: python3 scripts/strip-image-metadata.py FILE [FILE ...]
No coordinates are ever printed.
"""
import struct
import sys

PNG_DROP = {b'eXIf', b'tEXt', b'iTXt', b'zTXt', b'tIME'}


def orientation(exif):
    body = exif[6:]
    end = '<' if body[:2] == b'II' else '>'
    offset = struct.unpack(end + 'I', body[4:8])[0]
    count = struct.unpack(end + 'H', body[offset:offset + 2])[0]
    for k in range(count):
        entry = body[offset + 2 + 12 * k: offset + 14 + 12 * k]
        if struct.unpack(end + 'H', entry[:2])[0] == 0x0112:
            return struct.unpack(end + 'H', entry[8:10])[0]
    return 1


def orientation_block(value):
    ifd = struct.pack('>H', 1) + struct.pack('>HHIHH', 0x0112, 3, 1, value, 0) + struct.pack('>I', 0)
    payload = b'Exif\x00\x00' + b'MM' + struct.pack('>HI', 42, 8) + ifd
    return b'\xff\xe1' + struct.pack('>H', len(payload) + 2) + payload


def primary_end(data, start):
    """Offset just past the first EOI marker that follows the scan at `start`."""
    length = struct.unpack('>H', data[start + 2:start + 4])[0]
    i = start + 2 + length
    while i < len(data) - 1:
        if data[i] == 0xFF and data[i + 1] not in (0x00, 0xFF) and not 0xD0 <= data[i + 1] <= 0xD7:
            if data[i + 1] == 0xD9:
                return i + 2
            if data[i + 1] == 0xDA:  # progressive JPEGs have several scans
                i += 2 + struct.unpack('>H', data[i + 2:i + 4])[0]
                continue
            i += 2 + struct.unpack('>H', data[i + 2:i + 4])[0]  # other segment between scans
            continue
        i += 1
    return len(data)


def strip_jpeg(data):
    assert data[:2] == b'\xff\xd8', 'not a JPEG'
    out, keep_orientation, i = [data[:2]], 1, 2
    while i < len(data):
        if data[i] != 0xFF:
            raise ValueError('unexpected byte before scan data')
        marker = data[i + 1]
        if marker == 0xDA:  # start of scan: copy the image data, then stop at its end marker
            out.append(data[i:primary_end(data, i)])  # drops any trailing embedded images (MPF, gain maps)
            break
        if marker in (0x01,) or 0xD0 <= marker <= 0xD8:
            out.append(data[i:i + 2]); i += 2; continue
        length = struct.unpack('>H', data[i + 2:i + 4])[0]
        segment = data[i:i + 2 + length]
        payload = segment[4:]
        if marker == 0xE1 and payload.startswith(b'Exif\x00\x00'):
            keep_orientation = orientation(payload)
        elif marker in (0xE1, 0xED, 0xFE, 0xEC) or (marker == 0xE2 and not payload.startswith(b'ICC_PROFILE')):
            pass  # drop
        else:
            out.append(segment)
        i += 2 + length
    result = b''.join(out)
    if keep_orientation != 1:
        at = 2
        if result[2:4] == b'\xff\xe0':  # keep JFIF first
            at = 2 + 2 + struct.unpack('>H', result[4:6])[0]
        result = result[:at] + orientation_block(keep_orientation) + result[at:]
    return result


def strip_png(data):
    assert data[:8] == b'\x89PNG\r\n\x1a\n', 'not a PNG'
    out, i = [data[:8]], 8
    while i < len(data):
        length = struct.unpack('>I', data[i:i + 4])[0]
        kind = data[i + 4:i + 8]
        chunk = data[i:i + 12 + length]
        if kind not in PNG_DROP:
            out.append(chunk)
        i += 12 + length
    return b''.join(out)


def main(paths):
    for path in paths:
        data = open(path, 'rb').read()
        lower = path.lower()
        if lower.endswith(('.jpg', '.jpeg')):
            new = strip_jpeg(data)
        elif lower.endswith('.png'):
            new = strip_png(data)
        else:
            print('skipped', path); continue
        if new != data:
            open(path, 'wb').write(new)
        print(('cleaned ' if new != data else 'unchanged ') + path + f' ({len(data)} -> {len(new)} bytes)')


if __name__ == '__main__':
    main(sys.argv[1:])
