#!/usr/bin/env python3
"""Writes sources/blueprint/nodes/20-lists.txt: the eleven list nodes, once per item type.
Edit the texts here, then run:  python3 scripts/make-list-docs.py"""
import os

T = {
    'Float': dict(noun='number', plural='numbers', name='scores', decl='var scores float[] "10, 20, 30"',
                  lit='value=5', what='scores, prices, damage rolls',
                  trigger='e = event.keyPressed key=KEY_G', wire=None,
                  sink=['txt = string.fromFloat', 'out = debug.print'], sinkExec='out', sinkIn='txt.value',
                  sinkWires=['txt.text > out.message'], sinkSay='prints it', zero='0'),
    'String': dict(noun='text', plural='texts', name='items', decl='var items string[] "sword, key"',
                   lit='value=potion', what='an inventory, dialogue lines, level names',
                   trigger='e = event.keyPressed key=KEY_G', wire=None,
                   sink=['out = debug.print'], sinkExec='out', sinkIn='out.message', sinkWires=[],
                   sinkSay='prints it', zero='an empty text'),
    'Vec2': dict(noun='position', plural='positions', name='waypoints', decl='var waypoints vec2[] "100, 100; 300, 100; 300, 300"',
                 lit='value="200, 50"', what='patrol points, spawn places, a trail',
                 trigger='e = event.keyPressed key=KEY_G', wire=None,
                 sink=['out = entity.setPosition'], sinkExec='out', sinkIn='out.position', sinkWires=[],
                 sinkSay='moves the entity there', zero='0, 0'),
    'Entity': dict(noun='entity', plural='entities', name='enemies', decl='var enemies entity[]',
                   lit='', what='the enemies in range, the coins collected, the targets of a tower',
                   trigger='e = event.overlapBegin tag=enemy', wire='e.other',
                   sink=['out = msg.damage amount=1'], sinkExec='out', sinkIn='out.target', sinkWires=[],
                   sinkSay='applies 1 damage to it', zero='none'),
}

def entry(kind, s, d, pins, notes, use, text, graph):
    o = [f'### {kind}', f'S: {s}']
    o += [f'D: {x}' for x in d]
    o += [f'P {k}: {v}' for k, v in pins]
    o += [f'N: {x}' for x in notes]
    o += [f'U: {use}', f'T: {text}', 'G:'] + graph + ['']
    return o

out = []
for suf, t in T.items():
    n, N, L = t['noun'], t['plural'], t['name']
    ent = suf == 'Entity'
    key = 'e = event.keyPressed key=KEY_G'
    start_note = ('A list is a variable with its `list` chip turned on in the Variables panel. '
                  + ('An entity list starts empty.' if ent else f'Its start value is written with commas{" and semicolons, as `x, y; x, y`" if suf == "Vec2" else ", as `a, b, c`"}.'))
    dead = ['Entities that were destroyed drop out of the list by themselves.'] if ent else []
    lit = (' ' + t['lit']) if t['lit'] else ''

    # add
    g = [t['decl'], t['trigger'], f'a = list.add{suf}:{L}{lit}', 'e > a'] + ([f"{t['wire']} > a.value"] if ent else [])
    out += entry(f'list.add{suf}', f'Adds one {n} to the end of a list.',
                 [f'The list grows by one. Use a list for {t["what"]}.', start_note],
                 [('value', f'The {n} to add.')], dead,
                 'Remember each one' if not ent else 'Remember who is in range',
                 (f'Each enemy that enters the box is added to `{L}`.' if ent else f'Pressing G adds a {n} to `{L}`.'), g)
    # removeAt
    out += entry(f'list.removeAt{suf}', f'Removes the {n} at a position from a list.',
                 ['Positions count from 0: the first item is 0, the second 1. The items after it move up one place.'],
                 [('index', 'Position of the item to remove, from 0.')],
                 ['A position outside the list removes nothing and prints one warning.'],
                 'Take the first one off', f'Pressing G removes the first item of `{L}`.',
                 [t['decl'], key, f'r = list.removeAt{suf}:{L} index=0', 'e > r'])
    # removeValue
    trig2 = 'e = event.overlapEnd tag=enemy' if ent else key
    g = [t['decl'], trig2, f'r = list.removeValue{suf}:{L}{lit}', 'e > r'] + (['e.other > r.value'] if ent else [])
    out += entry(f'list.removeValue{suf}', f'Removes a {n} from a list by its value.',
                 [f'Finds the first item equal to the value and removes it. When the list does not hold it, nothing happens.'],
                 [('value', f'The {n} to remove.')], [],
                 'Forget who left' if ent else 'Use one up',
                 (f'An enemy that leaves the box is taken out of `{L}`.' if ent else f'Pressing G removes that {n} from `{L}`, if it is there.'), g)
    # clear
    out += entry(f'list.clear{suf}', 'Empties a list.', ['Every item is removed and the length becomes 0.'], [], [],
                 'Start over', f'Pressing G empties `{L}`.',
                 [t['decl'], key, f'c = list.clear{suf}:{L}', 'e > c'])
    # set
    g = [t['decl'], t['trigger'], f's = list.set{suf}:{L} index=0{lit}', 'e > s'] + ([f"{t['wire']} > s.value"] if ent else [])
    out += entry(f'list.set{suf}', f'Replaces the {n} at a position in a list.',
                 ['The list keeps its length; only that one item changes.'],
                 [('index', 'Position of the item to replace, from 0.'), ('value', f'The new {n}.')],
                 ['A position outside the list changes nothing and prints one warning. To make the list longer use Add To List.'],
                 'Change the first one',
                 (f'The enemy that enters becomes the first item of `{L}`.' if ent else f'Pressing G replaces the first item of `{L}`.'), g)
    # length
    out += entry(f'list.length{suf}', 'How many items a list holds.',
                 ['0 for an empty list. The last item is at position length minus 1.'] + (['Destroyed entities are not counted.'] if ent else []),
                 [('value', 'The number of items.')], [],
                 'Print the count', f'Pressing G prints how many items `{L}` holds.',
                 [t['decl'], key, f'n = list.length{suf}:{L}', 'txt = string.fromFloat', 'pr = debug.print', 'e > pr',
                  'n.value > txt.value', 'txt.text > pr.message'])
    # get
    g = [t['decl'], key, f'g = list.get{suf}:{L} index=0'] + t['sink'] + [f"e > {t['sinkExec']}", f"g.value > {t['sinkIn']}"] + t['sinkWires']
    out += entry(f'list.get{suf}', f'Reads the {n} at a position in a list.',
                 ['Positions count from 0. Decimals of the position are dropped.'],
                 [('index', 'Position of the item, from 0.'), ('value', f'The {n} there.')],
                 [f'A position outside the list gives {t["zero"]} and prints one warning. Check List Length first when unsure.'],
                 'Use the first one', f'Pressing G reads the first item of `{L}` and {t["sinkSay"]}.', g)
    # contains
    g = [t['decl'], t['trigger'], f'c = list.contains{suf}:{L}{lit}', 'b = flow.branch', 'pr = debug.print message="It is in the list"',
         'e > b', 'c.found > b.condition', 'b.true > pr'] + ([f"{t['wire']} > c.value"] if ent else [])
    out += entry(f'list.contains{suf}', f'True when a list holds a {n}.',
                 ['Looks through the list for an item equal to the value.'],
                 [('value', f'The {n} to look for.'), ('found', 'True when the list holds it.')], [],
                 'Check before acting',
                 (f'When an enemy enters, the graph prints a line if it is already in `{L}`.' if ent else f'Pressing G prints a line when `{L}` holds that {n}.'), g)
    # find
    g = [t['decl'], t['trigger'], f'f = list.find{suf}:{L}{lit}', 'txt = string.fromFloat', 'pr = debug.print', 'e > pr',
         'f.index > txt.value', 'txt.text > pr.message'] + ([f"{t['wire']} > f.value"] if ent else [])
    out += entry(f'list.find{suf}', f'The position of a {n} in a list.',
                 ['Gives the position of the first item equal to the value.'],
                 [('value', f'The {n} to look for.'), ('index', 'Its position, from 0. -1 when the list does not hold it.')], [],
                 'Print where it is',
                 (f'When an enemy enters, its position in `{L}` is printed, or -1.' if ent else f'Pressing G prints the position of that {n} in `{L}`, or -1.'), g)
    # random
    g = [t['decl'], key, f'r = list.random{suf}:{L}'] + t['sink'] + [f"e > {t['sinkExec']}", f"r.value > {t['sinkIn']}"] + t['sinkWires']
    out += entry(f'list.random{suf}', f'Picks a {n} from a list by chance.',
                 ['Every item has the same chance. Each read of the pin picks again, so store the result in a variable when two nodes must see the same pick.'],
                 [('value', f'The picked {n}. An empty list gives {t["zero"]}.')], [],
                 'Pick one at random', f'Pressing G takes a random item of `{L}` and {t["sinkSay"]}.', g)
    # forEach
    g = [t['decl'], key, f'f = list.forEach{suf}:{L}'] + t['sink'] + ['e > f', f"f.body > {t['sinkExec']}", f"f.item > {t['sinkIn']}"] + t['sinkWires']
    notes = ['A Delay inside the body does not wait between passes.']
    notes += (['The loop walks a copy of the live entities, so the body may destroy them or change the list.'] if ent
              else ['Items added inside the body are not visited in the same loop.'])
    out += entry(f'list.forEach{suf}', f'Runs a chain once for every {n} in a list.',
                 ['Walks the list from the first item to the last, all within one frame. When the loop is done, completed runs.'],
                 [('item', f'The current {n}. Readable only inside body.'), ('index', 'Its position, from 0. Readable only inside body.'),
                  ('body', 'Runs once per item.'), ('completed', 'Runs after the last pass.')], notes,
                 'Do something with each one', f'Pressing G goes through `{L}` and {t["sinkSay"].replace("it", "each item", 1)}.', g)

path = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sources', 'blueprint', 'nodes', '20-lists.txt')
open(path, 'w').write('\n'.join(out))
print(len([l for l in out if l.startswith('### ')]), 'entries')
