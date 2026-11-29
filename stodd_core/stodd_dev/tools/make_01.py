import sys, json
tpl = open(sys.argv[1]).read()
data = json.load(open(sys.argv[2]))
data['problems'] = []
data['dir'] = 'config/stodd/content'
txt = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
assert '/*BUILTIN*/null' in tpl
open(sys.argv[3], 'w').write(tpl.replace('/*BUILTIN*/null', txt))
