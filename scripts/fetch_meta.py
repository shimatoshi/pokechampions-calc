#!/usr/bin/env python3
"""ポケモンバトルデータベース チャンピオンズ の使用率ランキング上位を取得して
static/data/meta_top.json を生成する (仮想敵表の自動生成用)。

pokedb の方針「不特定多数が使うアプリはエンドユーザー端末から直接リクエストせず、
自前でダウンロードしてから使う」に従い、CI(1日1回)で取得してリポジトリに置く。

用法: python3 scripts/fetch_meta.py [--rule 0|1] [--top 50]
  rule 0 = シングル, 1 = ダブル
"""
import argparse
import html
import json
import os
import re
import sys
import urllib.request
from datetime import datetime, timezone, timedelta

BASE = 'https://champs.pokedb.tokyo'
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DATA = os.path.join(ROOT, 'static', 'data')


def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'pokechampions-calc meta fetcher (daily)'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode('utf-8')


def candidates(s):
    """pokedb表記 → names_pokemon_ja.json 表記の候補
    「イダイトウ (オス)」→「イダイトウ」/「イダイトウ (メス)」→「イダイトウ(♀)」
    「キュウコン (アローラ)」→「アローラキュウコン」/「フラエッテ:永遠」→「フラエッテ」"""
    s = html.unescape(s).strip()
    out = [s.replace(' ', '')]
    s = re.sub(r'\s*\(オス\)$', '', s)
    s = re.sub(r'\s*\(メス\)$', '(♀)', s)
    out.append(s.replace(' ', ''))
    m = re.match(r'(.+?)\s*\((.+)\)$', s)
    if m:
        out.append(m.group(2) + m.group(1))
    out.append(s.split(':')[0])
    return out


def slugify(name):
    # static/js/data.js spriteUrl() と同じ規則
    return re.sub(r'-+', '-', re.sub(r'[^a-z0-9-]', '-', name.lower())).strip('-')


def ensure_icon(pid):
    """収録外のポケモン(新レギュレーション追加分など)はPokeAPIのドット絵を自前に置く"""
    rel = f'img/meta/{pid}.png'
    path = os.path.join(ROOT, 'static', rel)
    if os.path.exists(path):
        return rel
    num = int(pid.split('-')[0])
    if pid.split('-')[1] != '00':
        return None  # フォルム違いはPokeAPIの番号体系と対応しないので名前だけ表示
    try:
        req = urllib.request.Request(f'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/{num}.png',
                                     headers={'User-Agent': 'pokechampions-calc'})
        with urllib.request.urlopen(req, timeout=30) as r:
            data = r.read()
    except Exception as e:
        print(f'アイコン取得失敗 {pid}: {e}', file=sys.stderr)
        return None
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(data)
    return rel


def fetch_types(pid):
    """収録外のポケモンのタイプをPokeAPIから取得 (相性の目安表示用)"""
    if pid.split('-')[1] != '00':
        return []
    try:
        req = urllib.request.Request(f'https://pokeapi.co/api/v2/pokemon/{int(pid.split("-")[0])}',
                                     headers={'User-Agent': 'pokechampions-calc'})
        with urllib.request.urlopen(req, timeout=30) as r:
            j = json.load(r)
        return [t['type']['name'].capitalize() for t in sorted(j['types'], key=lambda t: t['slot'])]
    except Exception as e:
        print(f'タイプ取得失敗 {pid}: {e}', file=sys.stderr)
        return []


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--rule', type=int, default=0)
    ap.add_argument('--top', type=int, default=50)
    args = ap.parse_args()

    page = fetch(f'{BASE}/pokemon/list?rule={args.rule}')
    season = re.search(r'show/\d{4}-\d{2}\?season=(\d+)', page)
    season = int(season.group(1)) if season else None
    updated = re.search(r'更新日\s*(?:<[^>]+>\s*)*([0-9/]+\s+[0-9:]+)', page)

    ja = json.load(open(os.path.join(DATA, 'names_pokemon_ja.json'), encoding='utf-8'))
    ja2en = {v.replace(' ', ''): k for k, v in ja.items()}

    # <a href="/pokemon/show/0445-00?season=8&rule=0"> ... 1 ... ガブリアス ... </a>
    entries, seen = [], set()
    for m in re.finditer(r'<a[^>]+href="/pokemon/show/(\d{4}-\d{2})\?season=\d+&(?:amp;)?rule=\d+"[^>]*>(.*?)</a>', page, re.S):
        pid, inner = m.group(1), m.group(2)
        text = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', inner))).strip()
        mm = re.match(r'(\d+)\s+(.+)', text)
        if not mm or pid in seen:
            continue
        seen.add(pid)
        rank, name_ja = int(mm.group(1)), mm.group(2)
        en = next((ja2en[c] for c in candidates(name_ja) if c in ja2en), None)
        icon = f'img/{slugify(en)}.webp' if en else ensure_icon(pid)
        entry = {'rank': rank, 'id': pid, 'ja': name_ja, 'name': en, 'icon': icon}
        if not en:
            entry['types'] = fetch_types(pid)
        entries.append(entry)
        if len(entries) >= args.top:
            break

    if len(entries) < 10:
        sys.exit(f'ランキングの解析に失敗しました ({len(entries)}件)。ページ構造が変わった可能性があります')
    missing = [e['ja'] for e in entries if not e['name']]
    if missing:
        print('種族データ未収録 (アイコン・タイプはPokeAPIから取得):', ', '.join(missing), file=sys.stderr)

    out = {
        'source': f'{BASE}/pokemon/list?season={season}&rule={args.rule}',
        'season': season,
        'rule': 'シングル' if args.rule == 0 else 'ダブル',
        'updated': updated.group(1) if updated else None,
        'fetched_at': datetime.now(timezone(timedelta(hours=9))).strftime('%Y-%m-%d %H:%M'),
        'pokemon': entries,
    }
    path = os.path.join(DATA, 'meta_top.json')
    try:
        old = json.load(open(path, encoding='utf-8'))
        if all(old.get(k) == out[k] for k in ('season', 'rule', 'updated', 'pokemon')):
            print('変更なし')
            return
    except (OSError, ValueError):
        pass
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print(f'{path}: シーズンM-{season} {out["rule"]} 上位{len(entries)}体 (未対応 {len(missing)})')


if __name__ == '__main__':
    main()
