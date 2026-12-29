"""Encode Office's existing Int16/Int8/RGB/Uint16 records without loss.

python mesh_pack.py kestrel.gz home.gz stripped-field.gz > model-data.js
Field's owner supplies 32 empty hand slots and assigns Home aliases at runtime.
"""
import base64
import gzip
import struct
import subprocess
import sys
from pathlib import Path


def records(raw):
    offset = 0
    for _ in range(60):
        n, m = struct.unpack_from('<II', raw, offset)
        end = offset + 8 + 12*n + 2*m
        yield raw[offset:end], n, m
        offset = end
    assert offset == len(raw)


def delta(values):
    previous = 0
    differences = []
    for value in values:
        differences.append((value - previous) & 65535)
        previous = value
    return bytes(d & 255 for d in differences) + bytes(d >> 8 for d in differences)


def encode(raw):
    out = bytearray(b'MP1\x00\x01')
    for data, n, m in records(raw):
        out.extend(struct.pack('<II', n, m))
        positions = struct.unpack_from('<'+'h'*(n*3), data, 8)
        for axis in range(3):
            out.extend(delta(positions[axis::3]))
        normals = data[8+6*n:8+9*n]
        for axis in range(3):
            out.extend(normals[axis::3])
        colors, table, ids = data[8+9*n:8+12*n], {}, []
        for i in range(0, len(colors), 3):
            key = colors[i:i+3]
            if key not in table:
                table[key] = len(table)
            ids.append(table[key])
        out.extend(struct.pack('<H', len(table)))
        out.extend(b''.join(table))
        out.extend(i & 255 for i in ids)
        if len(table) > 256:
            out.extend(i >> 8 for i in ids)
        out.extend(delta(struct.unpack_from('<'+'H'*m, data, 8+12*n)))
    return out


if __name__ == '__main__':
    if len(sys.argv) != 4:
        sys.exit('usage: mesh_pack.py kestrel.gz home.gz stripped-field.gz')
    raw = [gzip.decompress(Path(p).read_bytes()) for p in sys.argv[1:]]
    field = list(records(raw[2]))
    assert all(field[i][0] == bytes(8) for i in [15, 16, *range(30, 60)]), 'Field must omit the 32 shared groups'
    for symbol, data in zip(['packed', 'homeModel', 'fieldModel'], raw):
        packed = subprocess.check_output(['libdeflate-gzip', '-12', '-c'], input=encode(data))
        print(f"const {symbol}='{base64.b64encode(packed).decode()}';")
