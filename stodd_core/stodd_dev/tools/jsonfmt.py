"""Readable JSON for the content files: short objects and arrays stay on one line, long ones break up."""
import json

WIDTH = 120


def _scalar(v):
    return json.dumps(v, ensure_ascii=False)


def inline(v):
    if isinstance(v, dict):
        if not v:
            return '{}'
        return '{ ' + ', '.join(_scalar(k) + ': ' + inline(x) for k, x in v.items()) + ' }'
    if isinstance(v, list):
        if not v:
            return '[]'
        return '[' + ', '.join(inline(x) for x in v) + ']'
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    return _scalar(v)


def fmt(v, ind=0, key_len=0):
    one = inline(v)
    if len(one) + ind + key_len <= WIDTH or not isinstance(v, (dict, list)) or not v:
        return one
    pad = '  ' * (ind + 1)
    if isinstance(v, dict):
        parts = []
        for k, x in v.items():
            ks = _scalar(k) + ': '
            parts.append(pad + ks + fmt(x, ind + 1, len(ks)))
        return '{\n' + ',\n'.join(parts) + '\n' + '  ' * ind + '}'
    # a list of scalars: pack several per line
    if all(not isinstance(x, (dict, list)) for x in v):
        lines, cur = [], ''
        for x in v:
            s = inline(x)
            if cur and len(pad) + len(cur) + len(s) + 2 > WIDTH:
                lines.append(cur.rstrip())
                cur = ''
            cur += s + ', '
        if cur:
            lines.append(cur.rstrip(', '))
        return '[\n' + ',\n'.join(pad + l.rstrip(',') for l in lines) + '\n' + '  ' * ind + ']'
    return '[\n' + ',\n'.join(pad + fmt(x, ind + 1) for x in v) + '\n' + '  ' * ind + ']'


def dump(v, header=None):
    out = ''
    if header:
        out += ''.join('// ' + l + '\n' if l else '//\n' for l in header)
    return out + fmt(v) + '\n'
