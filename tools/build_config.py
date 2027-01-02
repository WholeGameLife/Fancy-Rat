"""Compile system workbooks into the shared web / WeChat data module."""
import argparse
from itertools import combinations
import json
import math
from pathlib import Path
import re
import sys
import tempfile
from zipfile import BadZipFile

from openpyxl import load_workbook
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SCHEMA = json.loads(Path(__file__).with_name('config_schema.json').read_text(encoding='utf-8'))
SHEETS = [ref for spec in SCHEMA.values() for ref in (spec['parts'] if 'parts' in spec else [spec['sheet']])]
BOOKS = sorted({ref.split('/')[0] for ref in SHEETS})
OUTPUT = ROOT / 'game/data.js'


def require(ok, message):
    if not ok:
        raise ValueError(message)


def number(value):
    return type(value) in (int, float) and math.isfinite(value) and abs(value) <= 2**53 - 1


def parse(cell, kind, title):
    where = f'{title} {cell.coordinate}'
    require(cell.data_type not in ('e', 'f'), f'{where} 请填写常量，检查公式或错误值')
    value = cell.value
    if isinstance(value, str):
        value = value.strip()
    if value is None or value == '':
        require(kind.endswith('?'), f'{where} 为必填项')
        return None
    code = kind[0]
    if code == 'b':
        require(str(value).lower() in ('true', 'false'), f'{where} 需要 TRUE 或 FALSE')
        return str(value).lower() == 'true'
    if code in ('n', 'i'):
        require(number(value), f'{where} 需要数字')
        if code == 'i':
            require(int(value) == value, f'{where} 需要整数')
            return int(value)
    if code == 'l':
        values = [part.strip() for part in str(value).split('|')]
        require(all(values), f'{where} 列表存在空项')
        return values
    if code == 'j':
        try:
            value = json.loads(str(value))
        except ValueError as error:
            raise ValueError(f'{where} 数组格式错误，使用半角逗号和方括号') from error
        require(isinstance(value, list), f'{where} 需要数组')
    if code == 's':
        require(isinstance(value, str), f'{where} 需要文本')
    return value


def read_sheet(books, ref, fields, spec):
    book, name = ref.split('/')
    title = f'{book}.xlsx / {name}'
    require(name in books[book], f'缺少工作表 {title}')
    ws = books[book][name]
    offset = 1 if name == '参数' else 0
    columns = [c.value for c in ws[3]]
    while columns and columns[-1] is None:
        columns.pop()
    require(columns == (['group'] if offset else []) + list(fields), f'{title} 第 3 行字段与结构定义不一致')
    rows = {}
    for cells in ws.iter_rows(min_row=5):
        if all(c.value is None for c in cells):
            continue
        cells = cells[offset:]
        require(all(c.value is None for c in cells[len(fields):]), f'{title} 第 {cells[0].row} 行有表外数据')
        row = {}
        for (key, kind), cell in zip(fields.items(), cells):
            value = parse(cell, kind, title)
            if value is None:
                continue
            row[key] = value
        key = row[columns[offset]]
        if name in ('角色帧', '行为权重', '加量菜名'):
            key = (key, row[columns[1]])
        require(key not in rows, f'{title} 第 {cells[0].row} 行重复键 {key}')
        rows[key] = row
    require(rows, f'{title} 缺少数据')
    # Canonical ordering preserves coat, room and starter indices after Excel sorting.
    if 'keys' in spec:
        diff = set(spec['keys']) ^ rows.keys()
        require(not diff, f'{title} 固定 ID 有增删，请检查 {diff}')
        return [rows[key] for key in spec['keys']]
    if 'types' in spec:
        diff = spec['types'].keys() ^ rows.keys()
        require(not diff, f'{title} 参数 ID 有增删，请检查 {diff}')
        return [rows[key] for key in spec['types']]
    missing = set(spec.get('required', [])) - rows.keys()
    require(not missing, f'{title} 缺少必要 ID {missing}')
    return list(rows.values())


def combine_parts(books, spec, fields):
    # Join by stable ID, then restore field order independently of how the files were sorted.
    primary = next(iter(fields))
    combined = {key: {primary: key} for key in spec['keys']}
    for name, part in spec['parts'].items():
        keys = part.get('keys', spec['keys'])
        columns = part['fields'].split() if 'fields' in part else fields
        subset = {field: fields[field] for field in columns}
        for row in read_sheet(books, name, subset, {'keys': keys}):
            key = row.pop(primary)
            target = combined[key]
            overlap = target.keys() & row.keys()
            require(not overlap, f'{name} {key} 字段重复 {overlap}')
            target.update(row)
    return list(combined.values())


def expand_fields(row, fields):
    result = {}
    for key in fields:
        if key not in row:
            continue
        obj = result
        *prefix, field = key.split('.')
        for parent in prefix:
            obj = obj.setdefault(parent, {})
        obj[field] = row[key]
    return result


def read_books(folder):
    books = {}
    tables = {}
    try:
        for book in BOOKS:
            path = folder / (book + '.xlsx')
            require(path.is_file(), f'缺少配置文件 {path}')
            books[book] = load_workbook(path, keep_links=False)
        for name, spec in SCHEMA.items():
            fields = dict(pair.split(':') for pair in spec['fields'].split())
            if 'parts' in spec:
                rows = combine_parts(books, spec, fields)
            else:
                rows = read_sheet(books, spec['sheet'], fields, spec)
            tables[name] = [expand_fields(row, fields) for row in rows]
    finally:
        for workbook in books.values():
            workbook.close()
    return tables


def by_id(rows):
    return {row['id']: row for row in rows}


def ascending(rows, field, title, start_zero=False):
    values = [row[field] for row in rows]
    require(all(a < b for a, b in zip(values, values[1:])), f'{title} {field} 需严格递增')
    if start_zero:
        require(values[0] == 0, f'{title} {field} 首项需为 0')


def source_files(table):
    return {key: ref.replace('/', '.xlsx / ') for ref, part in SCHEMA[table]['parts'].items() for key in part['keys']}


def parameters(t):
    sources = source_files('全局参数')
    values = {row['id']: row['value'] for row in t['全局参数']}
    for key, value in values.items():
        if key == 'enableDayNightLighting':
            require(str(value).lower() in ('true', 'false'), f'{sources[key]} {key} 填 TRUE 或 FALSE')
            values[key] = str(value).lower() == 'true'
            continue
        require(number(value) and value >= 0, f'{sources[key]} {key} 需要非负数')
        if key not in ('foodDecay', 'waterDecay', 'sleepDecayScale', 'energyDrainBase',
                       'energyDrainActive', 'energyRecoverFloor', 'energyRecoverFurniture'):
            require(int(value) == value, f'{sources[key]} {key} 需要整数')
    for key in ('needDecaySeconds', 'healthTickSeconds', 'dirtInterval', 'chewInterval',
                'giftInterval', 'wishCooldown', 'comfortGiftStep', 'gameMinutesPerRealSecond', 'cookDurationMs',
                'sleepWakeTapWindowMs', 'maxRats', 'maxRoomDirt', 'maxRoomRewards', 'maxRoomProps'):
        require(values[key] > 0, f'{sources[key]} {key} 需大于 0')
    for key in ('mealThreshold', 'defaultEnergy', 'wakeEnergyFloor', 'dishMaxFood',
                'warmHomeAvgLove', 'sleepMealThreshold'):
        require(values[key] <= 100, f'{sources[key]} {key} 上限 100')
    require(0 < values['maxOfflineSeconds'] <= values['maxOfflineGrowthSeconds'],
            '养成 / 参数 离线结算上限需为正数且不超过单次离线成长上限')
    require(values['startMinute'] < 1440, '行为.xlsx / 参数 startMinute 范围为 0～1439')
    extra = life_parameters(t)
    require(values.keys().isdisjoint(extra), '生活参数与全局参数 ID 重复')
    values.update(extra)
    return values


def life_parameters(t):
    types = SCHEMA['生活参数']['types']
    values = {}
    snacks = by_id(t['零食'])
    for row in t['生活参数']:
        key, value = row['id'], row['value']
        kind = types[key]
        title = f'生活.xlsx / 参数 {key}'
        if kind == 'snack':
            require(isinstance(value, str) and value in snacks and not snacks[value].get('party'),
                    f'{title} 请填普通零食 ID')
        elif kind == 'array':
            try:
                value = json.loads(str(value))
            except ValueError as exc:
                raise ValueError(f'{title} 需要整数数组') from exc
            require(isinstance(value, list) and value and all(type(x) is int and number(x) for x in value),
                    f'{title} 请填写非空整数数组')
        else:
            require(number(value) and value >= 0, f'{title} 需要非负数')
            if kind in ('int', 'positive', 'stat'):
                require(value == int(value), f'{title} 需要整数')
                value = int(value)
            if kind == 'positive':
                require(value > 0, f'{title} 需要正整数')
            if kind in ('chance', 'parent', 'stat'):
                limit = {'chance': 1, 'parent': 0.5, 'stat': 100}[kind]
                require(value <= limit, f'{title} 上限 {limit}')
        values[key] = value
    days = values['anniversaries']
    require(days[0] > 0 and days == sorted(set(days)), '生活 / 参数 anniversaries 需严格递增且为正数')
    require(values['lowLove'] < values['highLove'], '生活 / 参数 lowLove 应低于 highLove')
    require(values['lightNapMin'] <= min(values['dawnNapMax'], values['nightNapMax']) and
            values['lateNapMin'] <= values['lateNapMax'], '生活 / 参数 小睡时长上下界错误')
    require(values['onlineWindow'] <= values['returnAfter'] <= values['fastForwardAfter'] <= 300,
            '生活 / 参数 在线、返回、快速结算门槛应依次递增，逐秒模拟最多 300 秒')
    require(values['nameLimit'] <= 6 and values['shopQuantityLimit'] <= 9999,
            '生活 / 参数 名字最多 6 字，批量购买最多 9999 份')
    require(values['summaryAfter'] > values['fastForwardAfter'], '生活 / 参数 离线报告需晚于快速结算门槛')
    return values


def economy(t, params):
    for row in t['食材'] + t['家具玩具']:
        currency = row.pop('currency', '硬币')
        require(currency in ('硬币', '开心便便'), f"{row['id']} 货币请填硬币或开心便便")
        if currency == '开心便便':
            require(row.get('price', 0) > 0, f"{row['id']} 开心便便售价应为正整数")
            row['currency'] = 'happyPoop'
    tabs = t['商店页签']
    toys = [item for tab in tabs for item in tab.pop('toys', [])]
    require(sorted(toys) == sorted(SCHEMA['家具玩具']['parts']['家居/玩具']['keys']),
            '商店页签 请列出家居中的全部玩具，每件一次')
    amounts = [x['amount'] for x in t['主粮包']]
    require(min(amounts) > 0 and len(set(amounts)) == len(amounts), '主粮包 份数需为唯一正整数')

    return {
        'adoptionCost': params.pop('adoptionCost'), 'initialCoins': params.pop('initialCoins'),
        'shopTabs': tabs, 'toyShopItems': toys, 'foodPacks': t['主粮包']
    }


def food_tables(t):
    for name in ('食材', '零食', '主粮包', '房间解锁'):
        for row in t[name]:
            require(row.get('price', 0) >= 0, f"{name} {row['id']} 价格需非负")
    tiers = t['零食解锁']
    ascending(tiers, 'loveRequired', '零食解锁', True)
    require(sorted(x['tier'] for x in t['零食']) == [x['tier'] for x in tiers for _ in range(3)],
            '零食 当前商店每档显示三款，调整档位时需成对调换')
    ingredients = by_id(t['食材'])
    dishes = by_id(t['料理配方'])
    recipes = set()
    for key, dish in dishes.items():
        slots = [dish.pop('slot' + str(i), None) for i in range(1, 4)]
        recipe = [item for item in slots if item]
        if key == 'homeMix':
            require(not recipe and dish.get('fallback'), '料理配方 homeMix 需勾选保底并留空食材')
            dish['recipe'] = None
            continue
        require(not dish.get('fallback') and all(slots[:2]) and len(set(recipe)) == len(recipe),
                f'料理配方 {key} 需要 2～3 种不同食材')
        require(all(i in ingredients for i in recipe), f'料理配方 {key} 含未知食材 {recipe}')
        normalized = tuple(sorted(recipe))
        require(normalized not in recipes, f'料理配方 {key} 与已有配方重复')
        recipes.add(normalized)
        dish['recipe'] = recipe
    for row in t['零食'] + t['料理配方']:
        if 'rareBoost' in row:
            boost = row['rareBoost']
            require(boost.get('mult', 0) > 0 and boost.get('seconds', 0) > 0,
                    f"{row['id']} 稀有倍率与持续时间需同时为正数")
        require(bool(row.get('party')) == (row['id'] == 'cheesePlatter'), '零食 派对限定星光拼盘')
    for key, taste in by_id(t['口味反馈']).items():
        needed = ('fixedLove', 'fixedBond') if key == 'dislike' else ('loveMult', 'bondMult')
        require(all(taste.get(k, -1) >= 0 for k in needed), f'口味反馈 {key} 请检查 {needed}')
    chances = t['食性概率']
    for key, values in [('原型', [r['prob'] for r in chances])] + [(r['id'], list(r['weights'].values())) for r in chances]:
        require(min(values) >= 0 and math.isclose(sum(values), 1), f'食性概率 {key} 需非负且合计为 100%')
    milestones = {r['id']: {k: v for k, v in r.items() if k != 'id'} for r in t['口味里程碑']}
    for kind, limit in [('Snack', len(t['零食'])), ('Dish', len(recipes))]:
        require(0 < milestones['half' + kind].get('count', 0) < milestones['all' + kind].get('count', 0) <= limit,
                f'口味里程碑 {kind} 需递增且不超过 {limit}')
    ascending(t['食谱里程碑'], 'count', '食谱里程碑')
    for row in t['口味里程碑'] + t['食谱里程碑']:
        require(row['coins'] >= 0 and row.get('bond', 0) >= 0 and 0 < row.get('count', 1) <= len(t['零食']),
                '里程碑 请检查数量和奖励')
    require(t['食谱里程碑'][-1]['count'] <= len(recipes), '食谱里程碑 超出招牌菜数量')
    return milestones


def behavior_tables(t):
    traits = by_id(t['性格'])
    periods = by_id(t['昼夜时段'])
    require(set(periods) == {'dawn', 'day', 'dusk', 'night', 'lateNight'}, '昼夜时段 请保留五个时段 ID')
    actions = by_id(t['行为库'])
    for key, row in actions.items():
        require(row['layer'] in ('common', 'trait', 'rare'), f'行为库 {key} 层级错误')
        require(row['baseWeight'] >= 0 and row['cooldown'] >= 0 and row['duration'] > 0,
                f'行为库 {key} 检查权重、冷却和时长')
        if 'trait' in row:
            require(row['trait'] in traits, f'行为库 {key} 性格 ID 错误')
        if 'minMs' in row or 'maxMs' in row:
            require(0 < row.get('minMs', 0) <= row.get('maxMs', 0), f'行为库 {key} 随机时间区间错误')
            row['durationRange'] = [row.pop('minMs'), row.pop('maxMs')]
    owners = {**periods, **traits}
    for row in owners.values():
        row['behaviorWeights'] = {}
    for row in t['行为权重']:
        owner, action = row['owner'], row['behavior']
        require(owner in owners and action in actions and row['weight'] >= 0, f'行为权重 检查 {owner} 和 {action}')
        owners[owner]['behaviorWeights'][action] = row['weight']
    minutes = [0] * 1440
    transitions = by_id(t['光影过渡'])
    for key, period in periods.items():
        transition = transitions[key]
        require(0 <= transition['daylight'] <= 1 and transition['fadeIn'] >= 0 and transition['fadeOut'] > 0,
                f'光影过渡 {key} 请检查日光强度、渐入和渐出时间')
        period['lighting'].update({k: v for k, v in transition.items() if k != 'id'})
        require(0 < period['sleepThreshold'] <= 100 and period['energyDrainScale'] > 0, f'昼夜时段 {key} 门槛或倍率错误')
        light = period['lighting']
        tint = light.setdefault('ambientTint', None)
        require(tint is None or re.fullmatch(r'#[0-9a-fA-F]{8}', tint), f'昼夜时段 {key} 环境色应为 #RRGGBBAA 或留空')
        require(all(0 <= light[field] <= 1 for field in ('sunbeamAlpha', 'lampGlow')),
                f'昼夜时段 {key} 光束和夜灯强度应在 0~1 之间')
        start, end = period['start'], period['end']
        require(0 <= start < 1440 and 0 <= end < 1440 and start != end, f'昼夜时段 {key} 起止分钟无效')
        for i in range(start, end if end > start else end + 1440):
            minutes[i % 1440] += 1
    require(all(v == 1 for v in minutes), '昼夜时段 需连续覆盖 24 小时，检查空档或重叠')
    for starter in t['创始鼠']:
        starter['traits'].setdefault('secondary', None)
        require(all(k is None or k in traits for k in starter['traits'].values()), '创始鼠 性格 ID 错误')
        require(0 <= starter['coat'] < len(t['毛色']) and starter['gender'] in ('F', 'M'), '创始鼠 毛色序号或性别错误')
        for field, ids in starter['behaviorGenes'].items():
            require(all(i in actions for i in ids), f'创始鼠 {field} 引用了未知行为')
    return traits, periods, actions


def valid_id(key):
    return re.fullmatch(r'[a-zA-Z][a-zA-Z0-9_-]*', key) and key not in ('constructor', 'toString', 'hasOwnProperty')


def rect_ok(rect, width, height):
    if not rect or len(rect) != 4 or not all(number(n) for n in rect):
        return False
    x, y, w, h = rect
    return x >= 0 and y >= 0 and w > 0 and h > 0 and x + w <= width and y + h <= height


def artwork(t):
    pictures = by_id(t['图片资源'])
    assets = {}
    root = (ROOT / 'game/assets').resolve()
    for key, picture in pictures.items():
        filename = picture['path']
        w, h = picture['width'], picture['height']
        path = (root / filename).resolve()
        require(valid_id(key) and w > 0 and h > 0, f'图片资源 {key} 检查 ID 和尺寸')
        require(root in path.parents and re.fullmatch(r'[\w./-]+\.(png|jpe?g)', filename)
                and all(part not in ('', '.', '..') for part in filename.split('/')), f'图片资源 路径有误 {filename}')
        if not picture['enabled']:
            continue
        require(path.is_file(), f'图片资源 找不到已启用图片 {filename}')
        with Image.open(path) as img:
            require(img.width * h == img.height * w, f'图片资源 {key} 宽高比与基准尺寸不符')
            if key in ('side', 'back', 'pieces') or any(r['image'] == key for r in t['房间解锁']):
                require(img.size == (1248, 1248) and (w, h) == img.size, f'{key} 背景和家具图集需 1248×1248')
            img.verify()
        assets[key] = dict(path=filename, width=w, height=h)
    require({'side', 'back', 'pieces'} <= assets.keys(), '图片资源 需要家具的三张图集')
    for room in t['房间解锁']:
        require(room['image'] in assets and 245 < room['wallSeam'] < 1248 and len(room['rug']) == 3,
                f"房间背景 {room['id']} 背景、墙缝或地毯色组有误")

    def crop(row, optional=False):
        key = row['sheet']
        require(key in pictures and (optional or key in assets), f"{row['id']} 引用了缺失或关闭的图片 {key}")
        region = [row[k] for k in ('x', 'y', 'w', 'h')]
        require(rect_ok(region, pictures[key]['width'], pictures[key]['height']),
                f"{row['id']} 在 {key} 的裁切越界 {region}")
        return dict(sheet=key, crop=region)

    frames = {}
    coats = by_id(t['毛色'])
    for row in t['角色帧']:
        key = row['id']
        require(valid_id(key) and row['coat'] in coats, f'角色帧 {key} 检查帧组和毛色 ID')
        frames.setdefault(key, {})[row['coat']] = crop(row)
    for key, group in frames.items():
        require(group.keys() == coats.keys(), f'角色帧 {key} 四种毛色需齐全')
        frames[key] = [group[c] for c in coats]
    clips = {}
    for row in t['动画']:
        key = row['id']
        require(valid_id(key) and row['ms'] > 0 and row['height'] > 0 and row['mode'] in ('once', 'loop'),
                f'动画 {key} 检查标识、间隔、身高与模式')
        require(all(i in frames for i in row['frames']), f"动画 {key} 引用了未知帧组 {row['frames']}")
        clips[key] = {k: row[k] for k in ('frames', 'ms', 'mode', 'height', 'name', 'code', 'rank')}
    icons = [crop(r) for r in t['通用图标']]
    foods = {}
    for row in t['食物插图']:
        region = crop(row, optional=True)
        if row['sheet'] in assets:
            foods[row['id']] = region
    for entry in t['照顾属性'] + t['主粮包'] + t['家具玩具'] + t['家庭成就']:
        require(-1 <= entry.get('icon', 0) < len(icons), f'图标序号越界 {entry}')
    return dict(assets=assets, frames=frames, clips=clips, icons=icons, food=foods)


def furniture(t, assets):
    sources = source_files('家具玩具')
    items = by_id(t['家具玩具'])
    for sheet, fields in [('食水盆款式', ('capacity', 'seats', 'familyLimit', 'foodPrice', 'waterPrice')),
                          ('厕所款式', ('capacity', 'price'))]:
        for field in fields:
            ascending(t[sheet], field, sheet)
            if sheet == '厕所款式' and field == 'price':
                require(t[sheet][0][field] == 0, '基础厕所随第一餐赠送，价格应为 0')
            else:
                require(t[sheet][0][field] > 0, f'{sheet} {field} 需大于 0')
    bowls = t['食水盆款式']
    require(bowls[-1]['seats'] <= 4, '食水盆款式 座位布局最多支持 4 只')
    require(all(row['familyLimit'] * bowls[0]['capacity'] >= row['capacity'] for row in bowls),
            '食水盆款式 推荐只数对应的总容量不能小于单鼠容量')
    for kind in ('food', 'water'):
        items[kind + 'Bowl']['styles'] = [
            dict(style=row['style'], capacity=row['capacity'], seats=row['seats'], familyLimit=row['familyLimit'],
                 name=row[kind + 'Name'], price=row[kind + 'Price']) for row in bowls]
    items['litterBox']['styles'] = t['厕所款式']
    for room, first in zip(t['房间解锁'], ['sofa', 'stove', 'bed']):
        ids = room['furniture'] + room['decor']
        require(room['furniture'][0] == first and len(ids) == len(set(ids)) and set(ids) <= items.keys(),
                f"房间陈设 {room['id']} 家具 ID 或顺序错误")
        require(all(items[k]['category'] == 'decor' for k in room['decor']) and
                all(items[k]['category'] != 'decor' for k in room['furniture']),
                f"房间陈设 {room['id']} 请区分装饰和家具")
    for row in t['家具摆放']:
        key = row.pop('id')
        row.pop('name')
        item = items[key]
        item.pop('id')
        item.update(row)
        if 'styles' in item:
            item['price'] = item['styles'][0]['price']
        if 'beds' in item:
            require(item.get('shared') and 'rest' in item['tags'] and 1 <= item['beds'] <= 6 and
                    item.get('cushions') and all(item['cushions']), f'{key} 鼠窝需全家共享、1~6 个睡位及四向坐垫')
        require(item.get('price', 0) >= 0, f'{sources[key]} {key} 价格需非负')
        if 'sale' in item:
            sale = item['sale']
            require(item['category'] == 'furniture' and item.get('price', 0) > 0 and
                    0 <= sale.get('start', -1) < 1440 and 0 <= sale.get('end', -1) < 1440 and
                    sale['start'] != sale['end'], f'{key} 限时家具须有售价和两个不同的起止分钟（0~1439）')
        if key in ('foodBowl', 'waterBowl'):
            require(item.get('bowl') == key[:-4], f'{sources[key]} {key} 请检查盆类型')
        if key not in ('sofa', 'stove', 'bed', 'cottonNest', 'litterBox') and item['category'] != 'decor':
            require(item.get('price', 0) > 0, f'{sources[key]} {key} 商品价格需大于零')
        if item.get('consumable'):
            require(item.get('durability', 0) > 0, f'{sources[key]} {key} 缺少使用次数')
        pos = item['placement']
        if 'sheet' in pos:
            asset = assets.get(pos['sheet'])
            require(asset and asset['width'] == asset['height'] == 1248 and pos.get('crop'),
                    f'家具摆放 {key} 请启用 1248×1248 基准的独立图集并填写正面裁切')
        if not pos.get('crop') and not item.get('beds') and key not in ('foodBowl', 'waterBowl', 'litterBox', 'chewStick', 'cardboardBox'):
            require('icon' in item, f'{sources[key]} {key} 缺少正面裁切或图标')
        require(0 < pos['width'] <= 390 and 0 <= pos['x'] <= 390 and 0 <= pos['depth'] <= 1, f'家具摆放 {key} 坐标错误')
        view = item.get('views', {})
        for area in [pos.get('crop'), view.get('side'), view.get('back')]:
            if area is not None:
                require(rect_ok(area, 1248, 1248), f'家具摆放 {key} 裁切越界')
        if view:
            require(view.get('side') and view.get('back') and view.get('sideWidth', 0) > 0, f'家具摆放 {key} 视角不完整')
        if 'oldPos' in pos:
            require(len(pos['oldPos']) == 2 and all(number(n) for n in pos['oldPos']), f'家具摆放 {key} 兼容坐标错误')
        if 'cushions' in item:
            require(len(item['cushions']) == 4 and all(p is None or isinstance(p, list) and len(p) == 2 and
                    all(number(n) for n in p) for p in item['cushions']), f'家具摆放 {key} 坐垫偏移错误')
    return items


def check_life_tables(t, sim, traits, art):
    require(1 <= sim['albumLimit'] <= 300, '养成 / 参数 albumLimit 范围为 1～300')
    for stage in t['伙伴关系']:
        require(stage['weight'] > 0, '伙伴关系 选择权重需大于 0')
    initial = []
    for row in t['心愿内容']:
        key = row['id']
        require(row['weight'] > 0 and row['bonusWeight'] > 0, f'心愿内容 {key} 权重需大于 0')
        require(all(trait in traits for trait in row.get('traits', [])), f'心愿内容 {key} 偏好性格错误')
        if row.get('initial'):
            require(key in ('pet', 'follow'), f'心愿内容 {key} 初始心愿只能选摸摸或探险')
            initial.extend(row['initial'])
        for text in (row['text'], row.get('specialText', '')):
            clean = text.replace('{房间}', '')
            if key in ('snack', 'dish'):
                clean = clean.replace('{食物}', '')
            require(not re.search('[{}]', clean), f'心愿内容 {key} 台词变量错误')
    require(sorted(initial) == sorted(traits), '心愿内容 每种性格必须分配一个初始心愿')
    for row in t['回忆事件']:
        key = row['id']
        require(row['pose'] in art['clips'], f'回忆事件 {key} 动作 ID 错误')
        require(row['album'] in ('每次', '首次', '关闭'), f'回忆事件 {key} 相册收录选项错误')
        require(row['interval'] >= 0, f'回忆事件 {key} 最短间隔不能为负')
        require(len(row['title']) <= 8 and len(row['text']) <= 40, f'回忆事件 {key} 标题最多 8 字，正文最多 40 字')
        clean = re.sub(r'[{](鼠鼠|伙伴|详情|房间)[}]', '', row['title'] + row['text'])
        require(not re.search('[{}]', clean), f'回忆事件 {key} 标题或正文变量错误')


def recipe_variants(dishes, rows):
    # 按基础配方的食材顺序导出，Excel 排序不应改变抽取口味和每日提示的顺序。
    groups = {key: {} for key, dish in dishes.items() if not dish.get('fallback')}
    for row in rows:
        key, extra = row['dish'], row['extra']
        require(key in groups, f'加量菜名 {key} 不是招牌料理')
        parts = [part.strip() for part in extra.split('+')]
        subset = frozenset(parts)
        require(len(subset) == len(parts) and subset <= set(dishes[key]['recipe']),
                f'加量菜名 {key} 的 {extra} 食材错误')
        require(subset not in groups[key], f'加量菜名 {key} 的 {extra} 组合重复')
        groups[key][subset] = row['name']
    names = {}
    for key, variants in groups.items():
        recipe = dishes[key]['recipe']
        names[key] = {}
        for count in range(1, len(recipe) + 1):
            for parts in combinations(recipe, count):
                extra = '+'.join(parts)
                require(frozenset(parts) in variants, f'加量菜名 {key} 缺少组合 {extra}')
                names[key][extra] = variants[frozenset(parts)]
    return names


def stage_bonuses(t, stages, bonuses):
    levels = {row['level']: row for row in t[bonuses]}
    require(set(levels) == set(range(1, len(t[stages]) + 1)), f'{bonuses} 序号需从 1 开始逐一对应{stages}')
    for i, stage in enumerate(t[stages], 1):
        bonus = levels[i]
        require(all(v >= 0 for v in bonus.values() if number(v)), f'{bonuses} 第 {i} 档不能为负')
        stage.update({key: value for key, value in bonus.items() if key != 'level'})
        if 'label' in bonus:
            stage['label'] = (bonus['label'].replace('{减时}', str(bonus['giftReduce']))
                              .replace('{心情}', str(bonus['petLove'])).replace('{硬币}', str(bonus['wishBonus'])))
            require(not re.search('[{}]', stage['label']), f'{bonuses} 第 {i} 档提示变量错误')


def home_rules(t, items):
    for row in t['房间主题']:
        require(row['price'] >= 0 and len(row['rug']) == 3 and re.fullmatch('#[a-fA-F0-9]{8}', row['wall']) and
                all(re.fullmatch('#[a-fA-F0-9]{6}', color) for color in row['rug'] + [row['accent']]),
                f"房间主题 {row['id']} 价格或配色错误")
    for row in t['家具互动']:
        key, effect = row['id'], row['effect']
        require(key in items and row['seconds'] >= 0 and row['amount'] > 0, f'家具互动 {key} 家具、冷却或数量错误')
        require(effect in ('love', 'energy', 'ingredient', 'snack'), f'家具互动 {key} 未知效果')
        pool = row.get('pool', [])
        if effect == 'snack':
            choices = {food['id'] for food in t['零食'] if not food.get('party')}
            require(pool and set(pool) <= choices, f'家具互动 {key} 请填普通零食 ID')
        elif effect == 'ingredient':
            require(set(pool) <= by_id(t['食材']).keys(), f'家具互动 {key} 食材 ID 错误')
        else:
            require(not pool, f'家具互动 {key} 非物品奖励请留空候选物品')
        for field in ('hint', 'message'):
            row[field] = row[field].replace('{数量}', str(row['amount']))
            text = row[field]
            if effect in ('ingredient', 'snack') and field == 'message':
                text = text.replace('{食物}', '')
            require(not re.search('[{}]', text), f'家具互动 {key} {field} 提示变量错误')
    tags = {tag for item in items.values() for tag in item.get('tags', [])}
    for zone in t['活动角']:
        key = zone['key']
        require(zone['anchor'] in items and zone['radius'] > 0 and zone['friendBonus'] >= 0,
                f'活动角 {key} 家具、距离或加成错误')
        require(('tag' in zone and zone['tag'] in tags and 'bowl' not in zone) or
                ('tag' not in zone and zone.get('bowl') in ('food', 'water')), f'活动角 {key} 请填一个配对条件')
        zone['effect'] = zone['effect'].replace('{亲密度}', str(zone['friendBonus']))
    secret = t['小秘密'][0]
    require(1 <= len(secret['materials']) <= 5 and len(set(secret['materials'])) == len(secret['materials']),
            '小秘密 材料需为 1～5 种且不重复')
    require(set(secret['hidingPlaces']) <= items.keys(), '小秘密 藏粮地点需填家具 ID')
    require(0 <= secret['basket']['depth'] <= 1 and 0 <= secret['basket']['x'] <= 390, '小秘密 篮子坐标越界')
    secret.update(habits={r['id']: r['text'] for r in t['习惯手记']}, incidents={r['id']: r['text'] for r in t['捣蛋事件']})
    return dict(themes=by_id(t['房间主题']), interactions=by_id(t['家具互动']), zones=t['活动角'], secrets=secret,
                accessories={r['id']: r['name'] for r in t['饰品']}, achievements=t['家庭成就'])


def life_rules(t, sim, traits):
    stage_bonuses(t, '羁绊阶段', '羁绊加成')
    stage_bonuses(t, '伙伴关系', '伙伴加成')
    for row in t['抚摸奖励']:
        require(min(row['bond'], row['love']) >= 0, f"抚摸奖励 {row['id']} 不能为负")
    income = sorted(t['离线收益'], key=lambda r: r['seconds'])
    require(income[0]['seconds'] == 0 and all(r['seconds'] % 10 == 0 and r['scale'] >= 0 for r in income),
            '离线收益 需从 0 秒开始，按 10 秒步长配置，倍率非负')
    sim['offlineIncome'] = income
    for row in t['食性修正']:
        require(set(row['traits']) <= traits.keys() and row['appetite'] in by_id(t['食性概率']) and row['floor'] >= 0,
                f"食性修正 {row['id']} 请检查性格、食性和权重下限")
    titles = sorted(t['口味称号'], key=lambda r: r['order'])
    for row in titles:
        require(min(row['likes'], row['favorites'], row['dislikes']) >= 0 and
                row.get('maxDislikes', row['dislikes']) >= row['dislikes'], f"口味称号 {row['name']} 门槛错误")
    last = titles[-1]
    require(not (last['likes'] or last['favorites'] or last['dislikes']) and 'maxDislikes' not in last,
            '口味称号 最后一项请将下限设为 0 并留空上限')
    actions = t['动作组合'][0]
    poses = {'groom', 'nap', 'sniff', 'stand'}
    require(set(actions['idleActions']) <= poses and set(actions['awakeIdleActions']) <= poses - {'nap'},
            '动作组合 待机动作无效，清醒时不能小睡')
    rare = {row['id'] for row in t['行为库'] if row['layer'] == 'rare' and not row.get('sleep')}
    require(set(actions['feedRare']) <= rare, '动作组合 请填非睡眠的稀有行为 ID')
    clues = {r['id']: r['clue'] for r in t['食材谜面']}
    require(clues.keys() == by_id(t['食材']).keys(), '食材谜面 需对应商店全部食材 ID')
    for row in t['投喂台词']:
        require(not re.search('[{}]', (row['dish'] + row['snack']).replace('{食物}', '')),
                f"投喂台词 {row['id']} 变量错误")
    return dict(touch=by_id(t['抚摸奖励']), tasteTitles=titles, appetiteAdjustments=t['食性修正'],
                actions=actions, recipeClues=clues, tasteLines=by_id(t['投喂台词']))


def compile_data(t):
    sim = parameters(t)
    econ = economy(t, sim)
    traits, periods, actions = behavior_tables(t)
    require(len(t['成长阶段']) >= 2, '成长阶段至少需要幼年和成年两个阶段')
    ascending(t['成长阶段'], 'minAge', '成长阶段', True)
    ascending(t['羁绊阶段'], 'minBond', '羁绊阶段', True)
    ascending(t['伙伴关系'], 'minPoints', '伙伴关系', True)
    require(len(t['伙伴关系']) >= 2, '伙伴关系至少需要两个阶段')
    require(any(sim[k] > 0 for k in ('friendGroom', 'friendCuddle', 'friendMeal', 'friendParty')),
            '伙伴关系至少需要一种可以增加亲密度的互动')
    require(all(r['growth'] > 0 for r in t['成长阶段']), '成长阶段 体型倍率应为正数')
    sim.update(tasteMilestones=food_tables(t), tasteMultipliers=by_id(t['口味反馈']),
               recipeMilestones=t['食谱里程碑'], stages=t['成长阶段'], bondStages=t['羁绊阶段'],
               friendStages=t['伙伴关系'], partyFeastDurationMs=actions['party_feast']['duration'])
    genes = {r['id']: r['value'] for r in t['遗传参数']}
    for key, value in genes.items():
        if key.endswith('Chance'):
            require(0 <= value <= 1, f'遗传参数 {key} 概率范围为 0～1')
        else:
            require(value >= 0 and int(value) == value, f'遗传参数 {key} 需非负整数')
    art = artwork(t)
    check_life_tables(t, sim, traits, art)
    dishes = by_id(t['料理配方'])
    items = furniture(t, art['assets'])
    life = life_rules(t, sim, traits)
    return dict(sim=sim, timePeriods=periods, stats=t['照顾属性'], economy=econ,
                wishes=by_id(t['心愿内容']), memories=by_id(t['回忆事件']),
                snackTiers=t['零食解锁'], snacks=by_id(t['零食']), ingredients=by_id(t['食材']),
                dishes=dishes, recipeVariants=recipe_variants(dishes, t['加量菜名']), appetiteArchetypes=by_id(t['食性概率']),
                rooms=t['房间解锁'], furniture=items, coats=t['毛色'], traits=traits,
                starters=t['创始鼠'], behaviors=actions, genetics=genes, art=art,
                **life, **home_rules(t, items))


def render(data):
    payload = json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False)
    payload = payload.replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')
    return ("'use strict'\n\n// 自动生成。请编辑 config 下的 Excel，再运行 build.cmd。\n"
            'const GAME_DATA = ' + payload + "\n\nif (typeof module !== 'undefined') module.exports = GAME_DATA\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='只校验工作簿与已生成文件是否一致')
    args = parser.parse_args()
    tables = read_books(ROOT / 'config')
    data = compile_data(tables)
    content = render(data)
    if args.check:
        require(OUTPUT.is_file() and OUTPUT.read_text(encoding='utf-8') == content, '表格与 game/data.js 不一致，请执行 build.cmd')
    else:
        with tempfile.NamedTemporaryFile(dir=OUTPUT.parent, delete=False) as tmp:
            temp = Path(tmp.name)
            tmp.write(content.encode('utf-8'))
        try:
            temp.replace(OUTPUT)
        finally:
            temp.unlink(missing_ok=True)
    print('校验通过' if args.check else '已更新 game/data.js',
          f"· {len(BOOKS)} 本工作簿 · {len(SHEETS)} 张配置表 · {len(data['art']['clips'])} 个动画入口 · {len(data['art']['assets'])} 张启用图片")


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError, BadZipFile) as exc:
        sys.exit(f'配置错误 · {exc}')
