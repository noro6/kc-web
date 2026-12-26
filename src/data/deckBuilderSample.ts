export interface DeckBuilderNote {
  label: string;
  text: string;
}

export interface DeckBuilderNoteGroup {
  title: string;
  notes: DeckBuilderNote[];
}

/** サイト連携に載せる、このサイトが読み込むデッキビルダー形式の例 */
export const DECK_BUILDER_SAMPLE = `{
  "version": 4,
  "hqlv": 120,
  "f1": {
    "name": "春雨艦隊",
    "t": 0,
    "s1": {
      "id": 975,
      "lv": 188,
      "luck": 79,
      "hp": 37,
      "asw": 132,
      "exa": true,
      "items": {
        "i1": { "id": 577, "rf": 10 },
        "i2": { "id": 577, "rf": 10 },
        "i3": { "id": 577, "rf": 10 },
        "ix": { "id": 412, "rf": 10 }
      },
      "spi": [{ "kind": 1, "fp": 0, "tp": 1, "ar": 1, "ev": 0 }]
    },
    "s2": {
      "id": 975,
      "lv": 188,
      "luck": -1,
      "items": {
        "i1": { "id": 529, "rf": 10 }
      }
    }
  },
  "f2": {
    "name": "支援",
    "s1": {
      "id": 975,
      "lv": 188,
      "luck": -1,
      "items": {
        "i1": { "id": 529, "rf": 10 }
      }
    }
  },
  "a1": {
    "name": "第1基地航空隊",
    "mode": 1,
    "items": {
      "i1": { "id": 312, "rf": 2, "mas": 7, "ac": 4 },
      "i2": { "id": 225, "rf": 0, "mas": 7, "ac": 18 },
      "i3": { "id": 484, "rf": 10, "mas": 7, "ac": 18 },
      "i4": { "id": 484, "rf": 10, "mas": 7, "ac": 18 }
    },
    "sp": [1, 1]
  },
  "a2": {
    "name": "第2基地航空隊",
    "mode": 2,
    "items": {
      "i1": { "id": 312, "rf": 0, "mas": 7, "ac": 4 }
    }
  },
  "s": {
    "a": 0,
    "i": 0,
    "c": [
      {
        "c": 0,
        "pf": 1,
        "ef": 1,
        "f1": {
          "s": [
            { "id": 1512, "items": [{ "id": 1519 }, { "id": 1523 }, { "id": 1516 }] },
            { "id": 1513, "items": [{ "id": 1519 }] }
          ]
        }
      },
      {
        "c": 1,
        "pf": 1,
        "ef": 1,
        "f1": {
          "s": [
            { "id": 1512, "items": [{ "id": 1519 }, { "id": 1523 }, { "id": 1516 }] },
            { "id": 1513, "items": [{ "id": 1519 }] }
          ]
        }
      }
    ]
  }
}`;

export const DECK_BUILDER_NOTE_GROUPS: DeckBuilderNoteGroup[] = [
  {
    title: 'Home.デッキ例の全体',
    notes: [
      { label: 'version', text: 'Home.形式のバージョンです。このサイトは数値を見ていません。' },
      { label: 'hqlv', text: 'Home.司令部レベルです。無いときは 120 です。' },
    ],
  },
  {
    title: 'Home.デッキ例の艦隊',
    notes: [
      { label: 'name', text: 'Home.艦隊名です。空欄と、「第1艦隊」「第一艦隊」のような定型名は未設定になり、12文字で切ります。' },
      { label: 't', text: 'Home.f1 だけ見ます。0 が通常艦隊、1 が空母機動部隊、2 が水上打撃部隊、3 が輸送護衛部隊です。1 以上で連合になります。' },
      { label: 's1〜s7', text: 'Home.艦娘の位置です。s7 は7隻目で、空の枠は s6 まで作ります。' },
    ],
  },
  {
    title: 'Home.デッキ例の艦娘',
    notes: [
      { label: 'id', text: 'Home.艦娘idです。' },
      { label: 'lv', text: 'Home.レベルです。無いときは 99 です。' },
      { label: 'luck', text: 'Home.運です。0 以下か無いときは、素の運です。' },
      { label: 'hp', text: 'Home.耐久です。0 以下か無いときは、レベルに応じた素の耐久です。' },
      { label: 'asw', text: 'Home.表示対潜です。装備と改修を除いた差分を、対潜改修として取り込みます。0 以下は見ません。' },
      { label: 'exa', text: 'Home.補強増設を開放しているとき true です。' },
      { label: 'items', text: 'Home.装備です。' },
      { label: 'spi', text: 'Home.spi の先頭の kind だけ見ます。1 が海色リボン、2 が白たすきです。fp などの数値は見ません。' },
    ],
  },
  {
    title: 'Home.デッキ例の装備',
    notes: [
      { label: 'i1〜', text: 'Home.スロット順の装備です。艦娘はマスタのスロット数まで、基地は i1 から i4 まで読みます。' },
      { label: 'ix', text: 'Home.補強増設です。スロット数+1 のキーでも読めます。' },
      { label: 'id', text: 'Home.装備idです。' },
      { label: 'rf', text: 'Home.改修値です。' },
      { label: 'mas', text: 'Home.熟練度です。0 がなし、1 から 7 が熟練度です。' },
      { label: 'ac', text: 'Home.搭載数です。無いときは、艦娘はマスタの搭載数、基地は機種ごとの既定値です。' },
    ],
  },
  {
    title: 'Home.デッキ例の基地',
    notes: [
      { label: 'name', text: 'Home.基地名です。このサイトでは読み込みません。' },
      { label: 'mode', text: 'Home.0 が待機、1 が出撃、2 が防空です。' },
      { label: 'items', text: 'Home.基地の装備です。項目は艦娘の装備と同じです。' },
      { label: 'sp', text: 'Home.第1波と第2波の派遣先です。出撃 s のセル c と一致する戦闘へ送り、一致しなければ最後の戦闘です。' },
    ],
  },
  {
    title: 'Home.デッキ例の出撃',
    notes: [
      { label: 'a', text: 'Home.海域idです。' },
      { label: 'i', text: 'Home.マップidです。' },
      { label: 'c', text: 'Home.セルの配列です。並びが戦闘順になります。' },
    ],
  },
  {
    title: 'Home.デッキ例のセル',
    notes: [
      { label: 'c', text: 'Home.セルidです。a と i と組んで、このサイトのマス一覧を引きます。1-1 の A なら a が 1、i が 1、c が 1、2026夏 E-1 の A なら a が 62、i が 1、c が 1 です。当たるとマス名と戦闘形式と半径が入り、当たらないときは敵と陣形だけ入ります。' },
      { label: 'pf', text: 'Home.味方陣形です。1 単縦、2 複縦、3 輪形、4 梯形、5 単横、6 警戒、11 第一警戒、12 第二警戒、13 第三警戒、14 第四警戒です。最後のセルの値が、艦隊の陣形にもなります。' },
      { label: 'ef', text: 'Home.敵陣形です。番号は pf と同じです。' },
      { label: 'f1', text: 'Home.敵の第1艦隊です。先頭から 6 隻まで、id があるものだけ読みます。' },
      { label: 'f2', text: 'Home.敵の第2艦隊です。id がある敵艦を随伴として読みます。' },
    ],
  },
  {
    title: 'Home.デッキ例の敵',
    notes: [
      { label: 'id', text: 'Home.敵艦idです。' },
      { label: 'items', text: 'Home.敵の装備idです。このサイトでは読み込みません。' },
    ],
  },
];
