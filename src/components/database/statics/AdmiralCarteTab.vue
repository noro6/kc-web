<template>
  <div class="mt-3">
    <v-alert v-if="!preview && !shipStock.length" type="info" outlined>
      {{ $t('Database.自分のデータ比較案内') }}
    </v-alert>

    <template v-else>
      <!-- 上部ヒーローパネル＆主要KPI 4枚 -->
      <v-card outlined class="carte-hero-card mb-4">
        <img
          v-if="heroCutinShip && !preview"
          :src="`./img/ship/remodel/${heroCutinShip.id}.png`"
          class="hero-cutin-img"
          alt=""
        />
        <div class="hero-bg-overlay" />
        <div class="hero-content pa-4">
          <div class="hero-eyebrow">
            ADMIRAL FLEET DOSSIER<template v-if="cardDateLabel"> // {{ cardDateLabel }}</template><template v-if="cardPeriodLabel"> // {{ cardPeriodLabel }}</template>
          </div>
          <div class="d-flex align-center flex-wrap mt-1 hero-title-row">
            <div class="text-h6 font-weight-medium white--text d-flex align-center">
              <v-icon left color="light-blue lighten-2">mdi-card-account-details</v-icon>
              <span>{{ $t('Database.鎮守府カルテ') }}</span>
            </div>
            <v-btn
              color="light-blue darken-1"
              dark
              depressed
              class="ml-auto flex-shrink-0 hero-share-btn"
              @click="cardDialog = true"
            >
              <v-icon left small>mdi-image-multiple-outline</v-icon>
              {{ $t('Database.統計カード出力') }}
            </v-btn>
          </div>
          <div class="mt-2">
            <div
              v-for="(titleRow, titleRowIdx) in heroTitleRows"
              :key="`hero-title-row-${titleRowIdx}`"
              class="d-flex flex-wrap"
              :class="{ 'mt-1': titleRowIdx > 0 }"
            >
              <v-tooltip v-for="badge in titleRow" :key="badge.id" bottom color="black">
                <template v-slot:activator="{ on, attrs }">
                  <span
                    v-bind="attrs"
                    v-on="on"
                    class="hero-title-medal mr-2 mb-1"
                    :style="getTitleMedalStyle(badge.color)"
                  >
                    <span class="medal-dot" :style="{ backgroundColor: getTitleAccentHex(badge.color) }" />
                    <v-icon x-small dark class="mr-1">{{ badge.icon }}</v-icon>
                    <span>{{ getTitleText(badge) }}</span>
                  </span>
                </template>
                <span>{{ getTitleReason(badge) }}</span>
              </v-tooltip>
            </div>
          </div>

          <v-divider class="my-3 hero-divider" />

          <!-- 主要KPI 4枚 -->
          <div class="kpi-grid">
            <div
              v-for="kpi in summaryKpis"
              :key="kpi.key"
              class="kpi-box"
              :style="{ borderLeftColor: getTopPercentHex(kpi.topPercent) }"
            >
              <div class="d-flex align-center justify-space-between">
                <span class="kpi-label text-truncate">{{ $t(`Database.${kpi.titleKey}`) }}</span>
                <span class="kpi-dev">{{ $t('Database.偏差値') }} {{ statNum(kpi.deviation, 1) }}</span>
              </div>
              <div class="kpi-value mt-1">{{ formatMetricValue(kpi.value, kpi.decimals, kpi.unit) }}</div>
              <div class="kpi-bar-track mt-2">
                <div
                  class="kpi-bar-fill"
                  :style="{ width: `${preview ? 0 : kpi.percentile}%`, backgroundColor: getTopPercentHex(kpi.topPercent) }"
                />
              </div>
              <div class="d-flex align-center justify-space-between mt-1">
                <span class="kpi-top-pill" :style="{ color: getTopPercentHex(kpi.topPercent) }">
                  {{ $t('Database.上位') }} {{ statNum(kpi.topPercent, 1, '%') }}
                </span>
                <span class="kpi-pct-text">{{ preview ? '' : ('P' + kpi.percentile.toFixed(0)) }}</span>
              </div>
            </div>
          </div>
        </div>
      </v-card>

      <!-- 2種のレーダーチャート -->
      <div class="radar-grid mb-4">
        <v-card outlined class="pa-3">
          <div class="text-center body-2 font-weight-medium mb-1">{{ $t('Database.総合力レーダー') }}</div>
          <div class="text-center caption text--secondary mb-2">{{ $t('Database.パーセンタイル基準') }}</div>
          <statics-radar-chart
            :labels="radarSixLabels"
            :datasets="radarSixDatasets"
            :max="100"
            :step-size="20"
            :height="300"
            unit="%"
            :hide-value-labels="preview"
          />
        </v-card>
        <v-card outlined class="pa-3">
          <div class="text-center body-2 font-weight-medium mb-1">{{ $t('Database.艦種別経験値バランス') }}</div>
          <div class="text-center caption text--secondary mb-2">{{ $t('Database.経験値シェア比較') }}</div>
          <statics-radar-chart
            :labels="shipTypeLabels"
            :datasets="radarShipTypeDatasets"
            :max="shipTypeRadarMax"
            :step-size="10"
            :height="300"
            unit="%"
            :hide-value-labels="preview"
          />
        </v-card>
      </div>

      <!-- 全体指標パーセンタイル＆偏差値比較表 -->
      <v-card outlined class="mb-4">
        <div class="pa-2 px-3 d-flex flex-wrap align-center">
          <div class="d-flex align-center mr-3">
            <v-icon small left>mdi-chart-bar</v-icon>
            <span class="body-2 font-weight-medium">{{ $t('Database.全体指標ポジション比較') }}<template v-if="!preview"> ({{ visibleMetrics.length }})</template></span>
          </div>
          <v-btn-toggle v-model="metricCategory" mandatory class="ml-auto">
            <v-btn value="all" small>{{ $t('Database.絞込_すべて') }}</v-btn>
            <v-btn value="fleet" small>{{ $t('Database.カテゴリ_練度艦隊') }}</v-btn>
            <v-btn value="mod" small>{{ $t('Database.カテゴリ_改修資材') }}</v-btn>
            <v-btn v-if="hasMyItems" value="item" small>{{ $t('Fleet.装備') }}</v-btn>
          </v-btn-toggle>
        </div>
        <v-divider />
        <div class="table-scroll">
          <v-simple-table dense>
            <thead>
              <tr>
                <th class="text-no-wrap">{{ $t('Database.指標') }}</th>
                <th class="text-no-wrap text-right">{{ $t('Database.サーバー平均') }}</th>
                <th class="text-no-wrap text-right">{{ $t('Database.サーバー中央値') }}</th>
                <th class="text-no-wrap text-right">{{ $t('Database.あなたのデータ') }}</th>
                <th class="text-no-wrap text-center position-col">{{ $t('Database.位置') }}</th>
                <th class="text-no-wrap text-center">{{ $t('Database.上位率') }}</th>
                <th class="text-no-wrap text-center">{{ $t('Database.偏差値') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in visibleMetrics" :key="row.key">
                <td class="text-no-wrap caption">{{ $t(`Database.${row.titleKey}`) }}</td>
                <td class="text-right caption">{{ formatMetricValue(row.avg, row.decimals, row.unit) }}</td>
                <td class="text-right caption">{{ formatMetricValue(row.med, row.decimals, row.unit) }}</td>
                <td class="text-right caption font-weight-medium">{{ formatMetricValue(row.value, row.decimals, row.unit) }}</td>
                <td class="position-col">
                  <v-progress-linear
                    :value="preview ? 0 : row.percentile"
                    height="8"
                    rounded
                    :color="getTopPercentColor(row.topPercent)"
                    background-color="rgba(128,128,128,0.22)"
                  />
                </td>
                <td class="text-center py-2">
                  <v-chip small dark class="metric-chip metric-chip-percent" :color="getTopPercentColor(row.topPercent)">
                    {{ statNum(row.topPercent, 1, '%') }}
                  </v-chip>
                </td>
                <td class="text-center py-2">
                  <v-chip
                    small
                    class="metric-chip metric-chip-deviation"
                    :color="getChipColor(row.deviation)"
                    :light="row.deviation <= 55 && row.deviation > 38"
                    :dark="row.deviation > 55 || row.deviation <= 38"
                  >
                    {{ statNum(row.deviation, 1) }}
                  </v-chip>
                </td>
              </tr>
            </tbody>
          </v-simple-table>
        </div>
      </v-card>

      <!-- 艦娘 自分比較セクション -->
      <div class="d-flex flex-wrap align-center mb-2">
        <v-icon left color="blue">mdi-ferry</v-icon>
        <span class="subtitle-2 font-weight-medium">{{ $t('Database.艦娘の自分比較') }}</span>
        <v-spacer />
        <v-btn-toggle v-model="deviationOrigMode" mandatory class="ml-2">
          <v-btn :value="true" small>{{ $t('Database.艦娘単位統合') }}</v-btn>
          <v-btn :value="false" small>{{ $t('Database.改装形態別') }}</v-btn>
        </v-btn-toggle>
      </div>

      <div class="compare-grid mb-5">
        <!-- 偏愛度 TOP10 -->
        <v-card outlined>
          <div class="pa-2 d-flex align-center">
            <div class="body-2 font-weight-medium">{{ $t('Database.偏愛度ランキング') }} TOP10</div>
            <v-spacer />
            <v-btn
              small
              color="secondary"
              :disabled="shipComp.favorites.length <= 10"
              @click="openFullList('favorites')"
            >
              {{ $t('Database.さらに見る') }}
            </v-btn>
          </div>
          <v-divider />
          <v-simple-table dense>
            <tbody>
              <tr
                v-for="(row, idx) in shipComp.favorites.slice(0, 10)"
                :key="`fav_${row.origId}`"
                class="clickable-row"
                @click="$emit('open-detail', { mode: 'orig', id: row.origId, level: row.maxLevel })"
              >
                <td v-if="!isMobile" class="py-1 pr-0 text-right rank-cell">{{ statNum(idx + 1) }}</td>
                <td class="py-1 pr-0">
                  <div class="d-flex align-center">
                    <div class="fav-banner-wrap flex-grow-0">
                      <v-img :src="`./img/ship/banner/${row.data.id}.png`" height="28" width="112" />
                      <div
                        v-if="row.ribbonCount > 0"
                        class="fav-sp-item-img"
                        :class="{ 'shifted-left': row.tasukiCount > 0 }"
                      >
                        <v-img :src="'./img/util/miiro_min.png'" height="28" width="17" />
                      </div>
                      <div v-if="row.tasukiCount > 0" class="fav-sp-item-img">
                        <v-img :src="'./img/util/tasuki_min.png'" height="28" width="17" />
                      </div>
                    </div>
                    <div class="ml-1 min-width-0">
                      <div class="caption text-truncate ship-label">{{ getShipName(row.data) }}</div>
                      <div class="d-flex flex-wrap">
                        <span v-for="t in formatFavoriteTags(row, true).slice(0, 4)" :key="t" class="mini-tag mr-1">{{ t }}</span>
                      </div>
                    </div>
                  </div>
                </td>
                <td class="py-1 text-right caption text-no-wrap">{{ statNum(row.score, 1) }}</td>
              </tr>
            </tbody>
          </v-simple-table>
        </v-card>

        <!-- 艦娘別 合算EXP TOP10 -->
        <v-card outlined>
          <div class="pa-2 d-flex align-center">
            <div class="body-2 font-weight-medium">{{ $t('Database.艦娘別合算EXP') }} TOP10</div>
            <v-spacer />
            <v-btn
              small
              color="secondary"
              :disabled="shipComp.expRanking.length <= 10"
              @click="openFullList('expRanking')"
            >
              {{ $t('Database.さらに見る') }}
            </v-btn>
          </div>
          <v-divider />
          <v-simple-table dense>
            <tbody>
              <tr
                v-for="(row, idx) in shipComp.expRanking.slice(0, 10)"
                :key="`exp_${row.origId}`"
                class="clickable-row"
                @click="$emit('open-detail', { mode: 'orig', id: row.origId, level: row.maxLevel })"
              >
                <td v-if="!isMobile" class="py-1 pr-0 text-right rank-cell">{{ statNum(idx + 1) }}</td>
                <td class="py-1 pr-0">
                  <div class="d-flex align-center">
                    <v-img :src="`./img/ship/banner/${row.data.id}.png`" height="28" width="112" class="flex-grow-0" />
                    <div class="ml-1 min-width-0">
                      <div class="caption text-truncate ship-label">{{ getShipName(row.data) }}</div>
                      <div class="caption text--secondary ship-sub-meta">
                        Lv.{{ statNum(row.maxLevel) }}<template v-if="!preview && row.count >= 2"> / {{ row.count }}{{ $t('Database.隻') }}</template>
                      </div>
                    </div>
                  </div>
                </td>
                <td class="py-1 text-right caption text-no-wrap">{{ statInt(row.totalExp) }}</td>
              </tr>
            </tbody>
          </v-simple-table>
        </v-card>

        <!-- 艦娘Lv偏差値TOP10 -->
        <v-card outlined>
          <div class="pa-2 d-flex align-center">
            <div class="body-2 font-weight-medium">{{ $t('Database.艦娘偏差値') }} TOP10</div>
            <v-spacer />
            <v-btn small color="secondary" :disabled="shipComp.deviations.length <= 10" @click="openFullList('deviations')">
              {{ $t('Database.さらに見る') }}
            </v-btn>
          </div>
          <v-divider />
          <v-simple-table dense>
            <tbody>
              <tr
                v-for="(row, idx) in shipComp.deviations.slice(0, 10)"
                :key="`dev_${row.data.id}_${row.level}`"
                class="clickable-row"
                @click="$emit('open-detail', { mode: deviationOrigMode ? 'orig' : 'ship', id: deviationOrigMode ? row.origId : row.data.id, level: row.level })"
              >
                <td v-if="!isMobile" class="py-1 pr-0 text-right rank-cell">{{ statNum(idx + 1) }}</td>
                <td class="py-1 pr-0">
                  <div class="d-flex align-center">
                    <v-img :src="`./img/ship/banner/${row.data.id}.png`" height="28" width="112" class="flex-grow-0" />
                    <div class="ml-1 min-width-0">
                      <div class="caption text-truncate ship-label">{{ getShipName(row.data, !deviationOrigMode) }}</div>
                      <div class="caption ship-sub-meta ship-sub-meta-spacer" aria-hidden="true">&nbsp;</div>
                    </div>
                  </div>
                </td>
                <td class="py-1 text-right caption">Lv.{{ statNum(row.level) }}</td>
                <td class="py-1 text-right">
                  <v-chip small :color="row.color" :light="row.isLight" :dark="row.isDark">
                    {{ statNum(row.deviation, 1) }}
                  </v-chip>
                </td>
              </tr>
            </tbody>
          </v-simple-table>
        </v-card>

        <!-- 艦娘総EXP偏差値TOP10 -->
        <v-card outlined>
          <div class="pa-2 d-flex align-center">
            <div class="body-2 font-weight-medium">{{ $t('Database.艦娘総EXP偏差値') }} TOP10</div>
            <v-spacer />
            <v-btn small color="secondary" :disabled="shipComp.expDeviations.length <= 10" @click="openFullList('expDeviations')">
              {{ $t('Database.さらに見る') }}
            </v-btn>
          </div>
          <v-divider />
          <div v-if="!shipComp.expDeviations.length" class="pa-4 text-center caption text--secondary">
            {{ $t('Database.データなし') }}
          </div>
          <v-simple-table v-else dense>
            <tbody>
              <tr
                v-for="(row, idx) in shipComp.expDeviations.slice(0, 10)"
                :key="`edev_${row.data.id}_${row.origId}`"
                class="clickable-row"
                @click="$emit('open-detail', { mode: deviationOrigMode ? 'orig' : 'ship', id: deviationOrigMode ? row.origId : row.data.id, level: row.maxLevel })"
              >
                <td v-if="!isMobile" class="py-1 pr-0 text-right rank-cell">{{ statNum(idx + 1) }}</td>
                <td class="py-1 pr-0">
                  <div class="d-flex align-center">
                    <v-img :src="`./img/ship/banner/${row.data.id}.png`" height="28" width="112" class="flex-grow-0" />
                    <div class="ml-1 min-width-0">
                      <div class="caption text-truncate ship-label">{{ getShipName(row.data, !deviationOrigMode) }}</div>
                      <div class="caption text--secondary ship-sub-meta">
                        Lv.{{ statNum(row.maxLevel) }}<template v-if="!preview && row.count >= 2"> / {{ row.count }}{{ $t('Database.隻') }}</template>
                      </div>
                    </div>
                  </div>
                </td>
                <td class="py-1 text-right caption text-no-wrap">{{ statInt(row.totalExp) }}</td>
                <td class="py-1 text-right">
                  <v-chip small :color="row.color" :light="row.isLight" :dark="row.isDark">
                    {{ statNum(row.deviation, 1) }}
                  </v-chip>
                </td>
              </tr>
            </tbody>
          </v-simple-table>
        </v-card>

        <!-- レア着任艦TOP10 -->
        <v-card outlined>
          <div class="pa-2 d-flex align-center">
            <div class="body-2 font-weight-medium">{{ $t('Database.レア着任艦') }} TOP10</div>
            <v-spacer />
            <v-btn small color="secondary" :disabled="shipComp.rareOwned.length <= 10" @click="openFullList('rareShips')">
              {{ $t('Database.さらに見る') }}
            </v-btn>
          </div>
          <v-divider />
          <v-simple-table dense>
            <tbody>
              <tr
                v-for="(row, idx) in shipComp.rareOwned.slice(0, 10)"
                :key="`rs_${row.origId}`"
                class="clickable-row"
                @click="$emit('open-detail', { mode: 'orig', id: row.origId, level: row.maxLevel })"
              >
                <td v-if="!isMobile" class="py-1 pr-0 text-right rank-cell">{{ statNum(idx + 1) }}</td>
                <td class="py-1 pr-0">
                  <div class="d-flex align-center">
                    <v-img :src="`./img/ship/banner/${row.data.id}.png`" height="28" width="112" class="flex-grow-0" />
                    <div class="ml-1 caption text-truncate ship-label">{{ getShipName(row.data, !deviationOrigMode) }}</div>
                  </div>
                </td>
                <td class="py-1 text-right caption text-no-wrap">{{ statNum(row.rate, 1, '%') }}</td>
              </tr>
            </tbody>
          </v-simple-table>
        </v-card>

        <!-- 未着任の定番艦TOP10 -->
        <v-card outlined>
          <div class="pa-2 d-flex align-center">
            <div class="body-2 font-weight-medium">{{ $t('Database.未着任の定番艦') }} TOP10</div>
            <v-spacer />
            <v-btn small color="secondary" :disabled="shipComp.missingPopular.length <= 10" @click="openFullList('missingShips')">
              {{ $t('Database.さらに見る') }}
            </v-btn>
          </div>
          <v-divider />
          <div v-if="!shipComp.missingPopular.length" class="pa-4 text-center caption text--secondary">
            {{ $t('Database.全艦着任済み') }}
          </div>
          <v-simple-table v-else dense>
            <tbody>
              <tr
                v-for="(row, idx) in shipComp.missingPopular.slice(0, 10)"
                :key="`ms_${row.origId}`"
                class="clickable-row"
                @click="$emit('open-detail', { mode: 'orig', id: row.origId })"
              >
                <td v-if="!isMobile" class="py-1 pr-0 text-right rank-cell">{{ statNum(idx + 1) }}</td>
                <td class="py-1 pr-0">
                  <div class="d-flex align-center">
                    <v-img :src="`./img/ship/banner/${row.data.id}.png`" height="28" width="112" class="flex-grow-0" />
                    <div class="ml-1 caption text-truncate ship-label">{{ getShipName(row.data, !deviationOrigMode) }}</div>
                  </div>
                </td>
                <td class="py-1 text-right caption text-no-wrap">{{ statNum(row.rate, 1, '%') }}</td>
              </tr>
            </tbody>
          </v-simple-table>
        </v-card>
      </div>

      <!-- 装備 自分比較セクション -->
      <template v-if="hasMyItems">
        <div class="d-flex flex-wrap align-center mb-2">
          <v-icon left color="green">mdi-wrench</v-icon>
          <span class="subtitle-2 font-weight-medium">{{ $t('Database.装備の自分比較') }}</span>
          <v-spacer />
          <v-btn-toggle v-model="itemUseTopCohort" mandatory class="ml-2">
            <v-btn :value="false" small>{{ $t('Database.全体基準') }}</v-btn>
            <v-btn :value="true" small>
              <v-tooltip bottom color="black">
                <template v-slot:activator="{ on, attrs }">
                  <span v-bind="attrs" v-on="on" class="d-inline-flex align-center">
                    {{ $t('Database.上位20%提督基準') }}
                    <v-icon x-small class="ml-1">mdi-help-circle-outline</v-icon>
                  </span>
                </template>
                <span>{{ topCohortTooltipText }}</span>
              </v-tooltip>
            </v-btn>
          </v-btn-toggle>
        </div>

        <div class="compare-grid">
          <!-- 自慢のレア装備TOP10 -->
          <v-card outlined>
            <div class="pa-2 d-flex align-center">
              <div class="body-2 font-weight-medium">{{ $t('Database.自慢のレア装備') }} TOP10</div>
              <v-spacer />
              <v-btn small color="secondary" :disabled="itemComp.rareOwned.length <= 10" @click="openFullList('rareItems')">
                {{ $t('Database.さらに見る') }}
              </v-btn>
            </div>
            <v-divider />
            <v-simple-table dense class="compare-item-table">
              <tbody>
                <tr
                  v-for="(row, idx) in itemComp.rareOwned.slice(0, 10)"
                  :key="`ri_${row.data.id}`"
                  class="clickable-row"
                  @click="$emit('open-detail', { mode: 'item', id: row.data.id })"
                >
                  <td v-if="!isMobile" class="py-1 pr-0 text-right rank-cell">{{ statNum(idx + 1) }}</td>
                  <td class="py-1 pr-0 compare-item-name">
                    <div class="d-flex align-center min-width-0">
                      <v-img :src="`./img/type/icon${row.data.iconTypeId}.png`" height="26" width="26" class="flex-grow-0 flex-shrink-0" />
                      <div class="ml-1 caption text-truncate min-width-0">{{ getItemName(row.data) }}</div>
                    </div>
                  </td>
                  <td class="py-1 text-right caption text-no-wrap compare-item-value teal--text text--accent-4">{{ formatRareItemOwned(row) }}</td>
                  <td class="py-1 text-right caption text-no-wrap compare-item-value">{{ formatPercentRate(getRareItemRate(row)) }}</td>
                </tr>
              </tbody>
            </v-simple-table>
          </v-card>

          <!-- 自慢の★10レア装備TOP10 -->
          <v-card outlined>
            <div class="pa-2 d-flex align-center">
              <div class="body-2 font-weight-medium">{{ $t('Database.自慢の★10装備') }} TOP10</div>
              <v-spacer />
              <v-btn small color="secondary" :disabled="itemComp.rareMaxStar.length <= 10" @click="openFullList('rareMaxItems')">
                {{ $t('Database.さらに見る') }}
              </v-btn>
            </div>
            <v-divider />
            <div v-if="!itemComp.rareMaxStar.length" class="pa-4 text-center caption text--secondary">
              {{ $t('Database.該当装備なし') }}
            </div>
            <v-simple-table v-else dense class="compare-item-table">
              <tbody>
                <tr
                  v-for="(row, idx) in itemComp.rareMaxStar.slice(0, 10)"
                  :key="`rmx_${row.data.id}`"
                  class="clickable-row"
                  @click="$emit('open-detail', { mode: 'item', id: row.data.id })"
                >
                  <td v-if="!isMobile" class="py-1 pr-0 text-right rank-cell">{{ statNum(idx + 1) }}</td>
                  <td class="py-1 pr-0 compare-item-name">
                    <div class="d-flex align-center min-width-0">
                      <v-img :src="`./img/type/icon${row.data.iconTypeId}.png`" height="26" width="26" class="flex-grow-0 flex-shrink-0" />
                      <div class="ml-1 caption text-truncate min-width-0">{{ getItemName(row.data) }}</div>
                    </div>
                  </td>
                  <td class="py-1 text-right caption text-no-wrap compare-item-value">{{ preview ? '' : row.ownedMaxStarCount }}</td>
                  <td class="py-1 text-right caption text-no-wrap compare-item-value teal--text text--accent-4">{{ formatPercentRate(getRareMaxStarRate(row)) }}</td>
                </tr>
              </tbody>
            </v-simple-table>
          </v-card>

          <!-- 未所持の定番装備TOP10 -->
          <v-card outlined>
            <div class="pa-2 d-flex align-center">
              <div class="body-2 font-weight-medium">{{ $t('Database.未所持の定番装備') }} TOP10</div>
              <v-spacer />
              <v-btn small color="secondary" :disabled="itemComp.missingPopular.length <= 10" @click="openFullList('missingItems')">
                {{ $t('Database.さらに見る') }}
              </v-btn>
            </div>
            <v-divider />
            <div v-if="!itemComp.missingPopular.length" class="pa-4 text-center caption text--secondary">
              {{ $t('Database.該当装備なし') }}
            </div>
            <v-simple-table v-else dense class="compare-item-table">
              <tbody>
                <tr
                  v-for="(row, idx) in itemComp.missingPopular.slice(0, 10)"
                  :key="`mi_${row.data.id}`"
                  class="clickable-row"
                  @click="$emit('open-detail', { mode: 'item', id: row.data.id })"
                >
                  <td v-if="!isMobile" class="py-1 pr-0 text-right rank-cell">{{ statNum(idx + 1) }}</td>
                  <td class="py-1 pr-0 compare-item-name">
                    <div class="d-flex align-center min-width-0">
                      <v-img :src="`./img/type/icon${row.data.iconTypeId}.png`" height="26" width="26" class="flex-grow-0 flex-shrink-0" />
                      <div class="ml-1 caption text-truncate min-width-0">{{ getItemName(row.data) }}</div>
                    </div>
                  </td>
                  <td class="py-1 text-right caption text-no-wrap compare-item-value">{{ formatPercentRate(row.gap) }}</td>
                </tr>
              </tbody>
            </v-simple-table>
          </v-card>

          <!-- 改修不足のおすすめ装備TOP10 -->
          <v-card outlined>
            <div class="pa-2 d-flex align-center">
              <div class="body-2 font-weight-medium">{{ $t('Database.改修おすすめ装備') }} TOP10</div>
              <v-spacer />
              <v-btn small color="secondary" :disabled="itemComp.underRemodeled.length <= 10" @click="openFullList('underRemodeled')">
                {{ $t('Database.さらに見る') }}
              </v-btn>
            </div>
            <v-divider />
            <div v-if="!itemComp.underRemodeled.length" class="pa-4 text-center caption text--secondary">
              {{ $t('Database.該当装備なし') }}
            </div>
            <v-simple-table v-else dense class="compare-item-table">
              <tbody>
                <tr
                  v-for="(row, idx) in itemComp.underRemodeled.slice(0, 10)"
                  :key="`ur_${row.data.id}`"
                  class="clickable-row"
                  @click="$emit('open-detail', { mode: 'item', id: row.data.id })"
                >
                  <td v-if="!isMobile" class="py-1 pr-0 text-right rank-cell">{{ statNum(idx + 1) }}</td>
                  <td class="py-1 pr-0 compare-item-name">
                    <div class="d-flex align-center min-width-0">
                      <v-img :src="`./img/type/icon${row.data.iconTypeId}.png`" height="26" width="26" class="flex-grow-0 flex-shrink-0" />
                      <div class="ml-1 caption text-truncate min-width-0">{{ getItemName(row.data) }}</div>
                    </div>
                  </td>
                  <td class="py-1 text-right caption text-no-wrap compare-item-value">
                    <template v-if="!preview">{{ getUnderRemodeledTargetText(row) }}</template>
                  </td>
                </tr>
              </tbody>
            </v-simple-table>
          </v-card>
        </div>
      </template>
    </template>

    <!-- 一覧全件ダイアログ -->
    <v-dialog v-model="fullListDialog" width="540" :fullscreen="isMobile" scrollable>
      <v-card>
        <div class="pt-2 pb-1 px-3 d-flex align-center">
          <div class="body-2 font-weight-medium">{{ fullListTitle }}</div>
          <v-btn class="ml-auto" icon @click="fullListDialog = false">
            <v-icon>mdi-close</v-icon>
          </v-btn>
        </div>
        <v-divider />
        <div class="pa-2 d-flex align-center">
          <v-text-field v-model="fullKeyword" clearable dense outlined hide-details prepend-inner-icon="mdi-magnify" />
          <span class="caption text--secondary ml-2 text-no-wrap">{{ filteredFullRows.length }} / {{ fullRows.length }}</span>
        </div>
        <v-card-text class="pa-0 full-list-body">
          <v-simple-table dense class="full-list-table">
            <thead>
              <tr>
                <th class="text-right rank-cell text-no-wrap">{{ $t('Database.順位') }}</th>
                <th class="text-no-wrap">{{ $t('Database.名称') }}</th>
                <th
                  v-for="col in fullListColumns"
                  :key="col.key"
                  class="text-right text-no-wrap"
                >
                  {{ $t(col.header) }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(row, idx) in pagedFullRows"
                :key="`fl_${row.rank}_${idx}`"
                class="clickable-row"
                @click="$emit('open-detail', { mode: row.detailMode, id: row.detailId, level: row.detailLevel })"
              >
                <td class="text-right rank-cell caption text-no-wrap">{{ row.rank }}</td>
                <td class="py-1 pr-0 full-list-name">
                  <div class="d-flex align-center full-list-name-inner">
                    <v-img
                      v-if="row.isShip"
                      :src="`./img/ship/banner/${row.imgId}.png`"
                      height="26"
                      width="104"
                      class="flex-grow-0 flex-shrink-0 mr-1"
                    />
                    <v-img
                      v-else
                      :src="`./img/type/icon${row.imgId}.png`"
                      height="24"
                      width="24"
                      class="flex-grow-0 flex-shrink-0 mr-1"
                    />
                    <div class="min-width-0">
                      <div class="caption text-truncate">{{ row.name }}</div>
                      <div v-if="row.subText" class="caption text--secondary ship-sub-meta">{{ row.subText }}</div>
                    </div>
                  </div>
                </td>
                <td
                  v-for="(cell, cellIdx) in row.cells"
                  :key="`flc_${row.rank}_${cellIdx}`"
                  class="text-right caption full-list-value"
                >
                  {{ cell }}
                </td>
              </tr>
            </tbody>
          </v-simple-table>
        </v-card-text>
        <template v-if="fullPageCount > 1">
          <v-divider />
          <div class="pa-2 d-flex justify-center">
            <v-pagination v-model="fullPage" :length="fullPageCount" :total-visible="7" />
          </div>
        </template>
      </v-card>
    </v-dialog>

    <!-- SNSシェア用 鎮守府統計カードダイアログ -->
    <v-dialog v-model="cardDialog" width="1020" :fullscreen="isMobile" scrollable>
      <v-card>
        <div class="pa-2 px-3 d-flex flex-wrap align-center">
          <v-icon left small color="primary">mdi-image-outline</v-icon>
          <span class="body-2 font-weight-medium">{{ $t('Database.統計カード出力') }}</span>
          <v-spacer />
          <v-btn icon @click="cardDialog = false">
            <v-icon>mdi-close</v-icon>
          </v-btn>
        </div>
        <v-divider />

        <!-- カスタマイズコントロールバー（キャプチャ範囲外） -->
        <div class="pa-3 share-controls-bar">
          <!-- 1段目: カードテーマ（ダーク3種 + ライト3種） -->
          <div class="d-flex flex-wrap align-center share-control-row">
            <span class="caption text--secondary mr-2 my-1">{{ $t('Database.カードテーマ') }}</span>
            <v-btn
              v-for="t in cardThemeOptions"
              :key="`th_${t.key}`"
              small
              height="30"
              :outlined="cardTheme !== t.key"
              :depressed="cardTheme === t.key"
              :color="cardTheme === t.key ? 'primary' : undefined"
              class="theme-pick-btn mr-2 my-1"
              @click="cardTheme = t.key"
            >
              <span class="theme-swatch mr-1" :style="{ backgroundColor: t.swatchBg, borderColor: t.swatchAccent }" />
              {{ $t(`Database.${t.labelKey}`) }}
            </v-btn>
          </div>
          <!-- 2段目: 看板艦・提督名（テーマ行と分離し十分な幅を確保） -->
          <div class="share-inputs-row mt-2">
            <div class="share-control-select">
              <v-autocomplete
                v-model="selectedFlagshipOrigId"
                :items="flagshipSelectItems"
                item-text="label"
                item-value="origId"
                :filter="filterFlagshipItem"
                dense
                outlined
                hide-details
                clearable
                :label="$t('Database.看板艦')"
              />
            </div>
            <div class="share-control-name">
              <v-text-field
                v-model="customAdmiralName"
                dense
                outlined
                hide-details
                clearable
                maxlength="24"
                :label="$t('Database.提督名任意')"
              />
            </div>
            <div v-if="profile.titles.length" class="share-control-title-btn">
              <v-btn
                outlined
                color="primary"
                height="40"
                @click="cardTitleDialog = true"
              >
                <v-icon left small>mdi-medal-outline</v-icon>
                {{ $t('Database.カード表示称号変更') }}
                <span class="ml-1 caption">({{ cardBadges.length }}/4)</span>
              </v-btn>
            </div>
            <div class="share-control-title-btn">
              <v-btn
                outlined
                color="primary"
                height="40"
                @click="openProudItemDialog"
              >
                <v-icon left small>mdi-star-outline</v-icon>
                {{ $t('Database.自慢装備選択') }}
                <span class="ml-1 caption">({{ cardProudRows.length }}/3)</span>
              </v-btn>
            </div>
          </div>
          <!-- 自慢の装備欄を隠して偏愛度を拡張 -->
          <div class="share-expand-favorites mt-2">
            <v-checkbox
              v-model="expandCardFavorites"
              dense
              hide-details
              class="mt-0 pt-0"
              :label="$t('Database.カード偏愛度拡張')"
            />
          </div>
        </div>
        <v-divider />

        <v-card-text class="pa-3 share-dialog-scroll">
          <div
            id="admiral-carte-capture"
            class="share-card"
            :style="cardRootStyle"
          >
            <!-- 背景テクスチャ & コーナーブラケット (html2canvas互換) -->
            <div class="card-grid-bg" :style="cardGridBgStyle" />
            <div class="corner-bracket corner-tl" :style="{ borderColor: activeTheme.accent }" />
            <div class="corner-bracket corner-tr" :style="{ borderColor: activeTheme.accent }" />
            <div class="corner-bracket corner-bl" :style="{ borderColor: activeTheme.accent }" />
            <div class="corner-bracket corner-br" :style="{ borderColor: activeTheme.accent }" />

            <!-- カードヘッダー -->
            <div class="share-card-header" :style="{ borderBottomColor: activeTheme.border }">
              <div class="share-card-head-left">
                <div class="share-card-eyebrow" :style="{ color: activeTheme.accent }">
                  ADMIRAL FLEET STATISTICAL DOSSIER<template v-if="cardDateLabel"> // {{ cardDateLabel }}</template><template v-if="cardPeriodLabel"> // {{ cardPeriodLabel }}</template>
                </div>
                <div class="share-card-title-row">
                  <span class="share-card-title" :style="{ color: activeTheme.textPrimary }">
                    {{ trimmedAdmiralName || 'ADMIRAL FLEET STATISTICS ' }}
                  </span>
                  <span v-if="trimmedAdmiralName" class="share-card-title-sub" :style="{ color: activeTheme.textMuted }">
                    // ADMIRAL FLEET STATISTICS
                  </span>
                </div>
              </div>
              <div v-if="cardBadges.length" class="share-card-badges">
                <span
                  v-for="badge in cardBadges"
                  :key="`sb_${badge.id}`"
                  class="share-badge"
                  :style="getTitleMedalStyle(badge.color, activeTheme.isLight)"
                >
                  <span class="medal-dot" :style="{ backgroundColor: getTitleAccentHex(badge.color, activeTheme.isLight) }" />
                  <span>{{ getTitleText(badge) }}</span>
                </span>
              </div>
            </div>

            <!-- 3カラムメインボディ -->
            <div class="share-card-body">
              <!-- 左カラム: 看板艦ポートレート -->
              <div
                v-if="flagshipDisplay"
                class="flagship-panel"
                :style="{ background: activeTheme.panelBg, borderColor: activeTheme.border }"
              >
                <div class="flagship-frame" :style="flagshipFrameStyle">
                  <img
                    :src="flagshipImgSrc"
                    width="214"
                    :height="flagshipImgFallback ? 294 : 320"
                    class="flagship-card-img"
                    alt=""
                    @error="onFlagshipImgError"
                  />
                  <div
                    class="flagship-tag"
                    :style="{ borderColor: activeTheme.accent, color: activeTheme.accent, backgroundColor: activeTheme.pillBg }"
                  >
                    {{ isDefaultFlagship ? '#1 FAVORITE' : 'FLAGSHIP' }}
                  </div>
                  <div class="flagship-fade" :style="{ background: activeTheme.flagshipFade }" />
                </div>
                <div class="flagship-plate">
                  <div class="d-flex align-center justify-space-between">
                    <span class="flagship-name" :style="{ color: activeTheme.textPrimary }">{{ flagshipDisplay.name }}</span>
                    <span
                      class="flagship-lv-pill"
                      :style="{ borderColor: activeTheme.accent, color: activeTheme.accent, backgroundColor: activeTheme.pillBg }"
                    >
                      Lv.{{ flagshipDisplay.maxLevel }}
                    </span>
                  </div>
                  <div class="flagship-tags-row">
                    <span
                      v-for="t in flagshipDisplay.tags.slice(0, 4)"
                      :key="`ft_${t}`"
                      class="flagship-mini-tag"
                      :style="{ backgroundColor: activeTheme.tagBg, color: activeTheme.tagText }"
                    >
                      {{ t }}
                    </span>
                  </div>
                  <div class="flagship-foot-row">
                    <span class="flagship-score-label" :style="{ color: activeTheme.textMuted }">{{ $t('Database.偏愛度ランキング') }}</span>
                    <span class="flagship-score-val" :style="{ color: activeTheme.accent }">
                      {{ flagshipDisplay.score.toFixed(1) }}
                    </span>
                  </div>
                </div>
              </div>

              <!-- 中央カラム: KPI 2x2 + サマリーストリップ + TOP3 × 2 -->
              <div class="share-center-col">
                <div class="share-kpi-list">
                  <div
                    v-for="kpi in cardKpis"
                    :key="`sk_${kpi.key}`"
                    class="share-kpi-item"
                    :style="{
                      background: activeTheme.panelBg,
                      borderColor: activeTheme.border,
                      borderLeftColor: getTopPercentHex(kpi.topPercent, activeTheme.isLight),
                    }"
                  >
                    <div class="d-flex align-center justify-space-between">
                      <span class="share-kpi-label" :style="{ color: activeTheme.textMuted }">{{ $t(`Database.${kpi.titleKey}`) }}</span>
                      <span class="share-kpi-top" :style="{ color: getTopPercentHex(kpi.topPercent, activeTheme.isLight) }">
                        TOP {{ kpi.topPercent.toFixed(1) }}%
                      </span>
                    </div>
                    <div class="share-kpi-val" :style="{ color: activeTheme.textPrimary }">{{ formatMetricValue(kpi.value, kpi.decimals, kpi.unit) }}</div>
                    <div class="share-kpi-bar-track" :style="{ backgroundColor: activeTheme.trackBg }">
                      <div
                        class="share-kpi-bar-fill"
                        :style="{ width: `${kpi.percentile}%`, backgroundColor: getTopPercentHex(kpi.topPercent, activeTheme.isLight) }"
                      />
                    </div>
                  </div>
                </div>

                <!-- 1行サマリーストリップ -->
                <div
                  class="share-summary-strip"
                  :style="{ background: activeTheme.panelBg, borderColor: activeTheme.border }"
                >
                  <div v-for="cell in cardSummaryStrip" :key="`cs_${cell.label}`" class="summary-strip-cell">
                    <span class="strip-label" :style="{ color: activeTheme.textMuted }">{{ cell.label }}</span>
                    <span class="strip-val" :style="{ color: activeTheme.accent }">{{ cell.value }}</span>
                  </div>
                </div>

                <!-- 偏愛度 TOP 3 / 拡張時は TOP 8 -->
                <div
                  class="share-list-panel"
                  :class="{ 'share-list-panel-expanded': expandCardFavorites }"
                  :style="{ background: activeTheme.panelBg, borderColor: activeTheme.border }"
                >
                  <div class="share-section-title" :style="{ color: activeTheme.accent }">
                    {{ $t('Database.偏愛度ランキング') }} TOP {{ cardFavoriteTitleRank }}
                  </div>
                  <div class="share-list-rows">
                    <div v-for="(fav, idx) in cardFavoriteRows" :key="`sf_${fav.origId}`" class="share-ship-row">
                      <span class="share-rank" :style="{ color: getRankMedalColor(idx, activeTheme.isLight) }">#{{ idx + 1 }}</span>
                      <div class="share-banner-wrap">
                        <img :src="`./img/ship/banner/${fav.data.id}.png`" height="20" width="80" class="share-banner-img" alt="" />
                        <img
                          v-if="fav.ribbonCount > 0"
                          :src="'./img/util/miiro_min.png'"
                          height="20"
                          width="12"
                          class="share-sp-item-img"
                          :class="{ 'shifted-left': fav.tasukiCount > 0 }"
                          alt=""
                        />
                        <img
                          v-if="fav.tasukiCount > 0"
                          :src="'./img/util/tasuki_min.png'"
                          height="20"
                          width="12"
                          class="share-sp-item-img"
                          alt=""
                        />
                      </div>
                      <span class="share-name">{{ getShipName(fav.data) }}</span>
                      <span v-if="formatFavoriteCardMeta(fav)" class="share-count-sub" :style="{ color: activeTheme.textMuted }">{{ formatFavoriteCardMeta(fav) }}</span>
                      <span class="share-meta" :style="{ color: activeTheme.accent }">Lv.{{ fav.maxLevel }}</span>
                    </div>
                  </div>
                </div>

                <!-- 自慢の装備。未選択時は赤字の案内だけ出す -->
                <div
                  v-if="!expandCardFavorites"
                  class="share-list-panel"
                  :style="{ background: activeTheme.panelBg, borderColor: activeTheme.border }"
                >
                  <div class="share-section-title" :style="{ color: activeTheme.accent }">{{ $t('Database.自慢の装備') }}</div>
                  <div v-if="cardProudRows.length" class="share-list-rows">
                    <div v-for="(it, idx) in cardProudRows" :key="`si_${it.id}_${it.remodel}`" class="share-item-row">
                      <span class="share-rank" :style="{ color: getRankMedalColor(idx, activeTheme.isLight) }">#{{ idx + 1 }}</span>
                      <img :src="`./img/type/icon${it.data.iconTypeId}.png`" height="20" width="20" alt="" />
                      <span class="share-name">{{ getItemName(it.data) }}</span>
                      <span class="share-proud-star" :style="{ color: activeTheme.accent }">{{ proudItemStarText(it) }}</span>
                      <span class="share-proud-count" :style="{ color: activeTheme.accent }">{{ proudItemCountText(it) }}</span>
                      <span class="share-proud-total" :style="{ color: activeTheme.textPrimary }">{{ proudItemTotalText(it) }}</span>
                    </div>
                  </div>
                  <div v-else class="share-proud-empty">
                    <div class="share-proud-empty-main">{{ $t('Database.自慢の装備を選んでください') }}</div>
                    <div class="share-proud-empty-hint" :style="{ color: activeTheme.textMuted }">
                      {{ $t('Database.自慢装備変更案内') }}
                    </div>
                  </div>
                </div>
              </div>

              <!-- 右カラム: 総合力レーダー + 艦種経験値TOP3 -->
              <div class="share-right-col">
                <div
                  class="share-radar-panel"
                  :style="{ background: activeTheme.panelBg, borderColor: activeTheme.border }"
                >
                  <div class="share-section-title text-center mb-1" :style="{ color: activeTheme.accent }">
                    {{ $t('Database.総合力レーダー') }}
                  </div>
                  <div class="share-radar-wrap">
                    <statics-radar-chart
                      v-if="cardDialog"
                      :key="`card_radar_${cardTheme}`"
                      :labels="radarSixLabels"
                      :datasets="cardRadarSixDatasets"
                      :max="100"
                      :step-size="25"
                      :height="196"
                      :disable-animation="true"
                      :force-dark="!activeTheme.isLight"
                      :show-legend="false"
                      :compact="true"
                      :label-color="activeTheme.radarLabel"
                      :grid-color="activeTheme.radarGrid"
                      unit="%"
                    />
                  </div>
                  <div class="share-radar-legend" :style="{ color: activeTheme.textMuted }">
                    <span class="legend-item">
                      <span class="legend-swatch" :style="{ backgroundColor: activeTheme.radarLine }" />
                      {{ $t('Database.あなた') }}
                    </span>
                    <span class="legend-item">
                      <span class="legend-dash legend-med" :style="{ borderTopColor: activeTheme.radarMedColor }" />
                      {{ $t('Database.中央値_短') }}
                    </span>
                    <span class="legend-item">
                      <span class="legend-dash legend-top10" :style="{ borderTopColor: activeTheme.radarTop10Color }" />
                      {{ $t('Database.上位10%_短') }}
                    </span>
                  </div>
                </div>

                <div
                  class="share-type-panel"
                  :style="{ background: activeTheme.panelBg, borderColor: activeTheme.border }"
                >
                  <div class="share-section-title mb-1" :style="{ color: activeTheme.accent }">
                    {{ $t('Database.艦種経験値トップ') }}
                  </div>
                  <div v-for="st in cardTopShipTypes" :key="`stt_${st.idx}`" class="share-type-row">
                    <div class="d-flex align-center justify-space-between share-type-labels">
                      <span class="share-type-name" :style="{ color: activeTheme.textPrimary }">{{ st.label }}</span>
                      <span>
                        <span class="share-type-avg" :style="{ color: activeTheme.textSubtle }">({{ st.serverShare.toFixed(0) }}%)</span>
                        <span class="share-type-val ml-1" :style="{ color: activeTheme.accent }">{{ st.userShare.toFixed(1) }}%</span>
                      </span>
                    </div>
                    <div class="share-type-bar-track" :style="{ backgroundColor: activeTheme.trackBg }">
                      <div
                        class="share-type-bar-fill"
                        :style="{ width: `${st.barPct}%`, backgroundColor: activeTheme.accent }"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- カードフッター -->
            <div class="share-card-footer" :style="{ borderTopColor: activeTheme.border, color: activeTheme.textMuted }">
              <span>{{ $t('Common.制空権シミュレータ') }}{{ isNotJapanese ? ' ' : '' }}v{{ $store.state.siteVersion }}</span>
              <span>https://kc.noro6.net</span>
            </div>
          </div>
        </v-card-text>
        <v-divider />
        <v-card-actions class="pa-3 d-flex flex-wrap align-center">
          <v-chip
            v-if="copyStatusText"
            small
            dark
            :color="copyStatusError ? 'error' : 'success'"
            class="my-1 mr-2"
          >
            {{ copyStatusText }}
          </v-chip>
          <v-spacer />
          <v-btn
            color="indigo"
            dark
            :loading="expanding"
            :disabled="!canExportCard || capturing || copying"
            class="my-1 mr-2"
            @click="openExpandedCard"
          >
            <v-icon left small>mdi-magnify-plus-outline</v-icon>
            {{ $t('Database.拡大表示') }}
          </v-btn>
          <v-btn
            v-if="canCopyImage"
            color="teal darken-1"
            dark
            :loading="copying"
            :disabled="!canExportCard || capturing || expanding"
            class="my-1 mr-2"
            @click="copyCarteCard"
          >
            <v-icon left small>mdi-content-copy</v-icon>
            {{ $t('Database.画像をコピー') }}
          </v-btn>
          <v-btn
            color="primary"
            :loading="capturing"
            :disabled="!canExportCard || copying || expanding"
            class="my-1"
            @click="captureCarteCard"
          >
            <v-icon left small>mdi-download</v-icon>
            {{ $t('Database.画像として保存') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- カード表示称号の選択ダイアログ -->
    <v-dialog v-model="cardTitleDialog" width="840" :fullscreen="isMobile" scrollable>
      <v-card :class="{ 'card-title-dialog-mobile': isMobile }">
        <div class="pt-2 pb-1 px-3 d-flex align-center">
          <div>
            <div class="body-2 font-weight-medium">{{ $t('Database.カード表示称号変更') }}</div>
            <div class="caption text--secondary">
              {{ $t('Database.カード表示称号案内') }}
              <span class="ml-1">({{ cardBadges.length }}/4)</span>
            </div>
          </div>
          <v-btn class="ml-auto" icon @click="cardTitleDialog = false">
            <v-icon>mdi-close</v-icon>
          </v-btn>
        </div>
        <v-divider />
        <v-card-text class="pa-3 card-title-dialog-body">
          <div class="card-title-selected-block">
            <div class="caption text--secondary mb-2">
              {{ $t('Database.カード表示称号選択中') }} ({{ cardBadges.length }}/4)
            </div>
            <div class="card-title-selected-row">
              <button
                v-for="badge in cardBadges"
                :key="`sel_${badge.id}`"
                type="button"
                class="card-title-selected-chip"
                @click="toggleCardTitle(badge.id)"
              >
                <v-icon x-small class="mr-1" :color="badge.color">{{ badge.icon }}</v-icon>
                <span>{{ getTitleText(badge) }}</span>
                <v-icon x-small class="ml-1">mdi-close</v-icon>
              </button>
              <span v-if="!cardBadges.length" class="caption text--secondary">
                {{ $t('Database.カード表示称号未選択') }}
              </span>
            </div>
          </div>
          <div
            v-for="group in cardTitleGroups"
            :key="group.key"
            class="card-title-group"
          >
            <div class="caption text--secondary mb-2">
              {{ $t(`Database.${group.labelKey}`) }}
            </div>
            <div class="card-title-option-grid">
              <button
                v-for="badge in group.titles"
                :key="`dlg_${badge.id}`"
                type="button"
                class="card-title-option"
                :class="{
                  'card-title-option-selected': isCardTitleSelected(badge.id),
                  'card-title-option-disabled': !isCardTitleSelected(badge.id) && cardBadges.length >= 4,
                }"
                :disabled="!isCardTitleSelected(badge.id) && cardBadges.length >= 4"
                @click="toggleCardTitle(badge.id)"
              >
                <v-icon class="card-title-option-check" :color="isCardTitleSelected(badge.id) ? 'primary' : undefined">
                  {{ isCardTitleSelected(badge.id) ? 'mdi-checkbox-marked' : 'mdi-checkbox-blank-outline' }}
                </v-icon>
                <v-icon small class="mr-2" :color="badge.color">{{ badge.icon }}</v-icon>
                <div class="card-title-option-text">
                  <div class="card-title-option-name">{{ getTitleText(badge) }}</div>
                  <div class="caption text--secondary">{{ getTitleReason(badge) }}</div>
                </div>
              </button>
            </div>
          </div>
          <div v-if="cardBadges.length >= 4" class="caption text--secondary mt-1">
            {{ $t('Database.カード表示称号上限') }}
          </div>
        </v-card-text>
        <v-divider />
        <v-card-actions class="pa-3">
          <v-spacer />
          <v-btn color="primary" depressed @click="cardTitleDialog = false">
            {{ $t('Common.閉じる') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- 自慢装備の選択ダイアログ -->
    <v-dialog v-model="proudItemDialog" width="640" :fullscreen="isMobile" scrollable>
      <v-card>
        <div class="pt-2 pb-1 px-3 d-flex align-center">
          <div>
            <div class="body-2 font-weight-medium">{{ $t('Database.自慢装備選択') }}</div>
            <div class="caption text--secondary">
              {{ $t('Database.自慢装備選択案内') }}
              <span class="ml-1">({{ cardProudRows.length }}/3)</span>
            </div>
            <div v-if="cardProudRows.length >= 2" class="caption text--secondary">
              {{ $t('Database.自慢装備並び替え案内') }}
            </div>
          </div>
          <v-btn class="ml-auto" icon @click="proudItemDialog = false">
            <v-icon>mdi-close</v-icon>
          </v-btn>
        </div>
        <v-divider />
        <v-card-text class="pa-3">
          <draggable
            v-model="cardProudItems"
            handle=".proud-item-drag"
            animation="160"
            ghost-class="proud-item-slot-ghost"
            @end="onProudItemSortEnd"
          >
            <div
              v-for="(row, idx) in cardProudRows"
              :key="`proud_filled_${row.id}`"
              class="proud-item-slot"
            >
              <button
                type="button"
                class="proud-item-drag"
                :aria-label="$t('Database.自慢装備並び替え')"
              >
                <v-icon small>mdi-drag</v-icon>
              </button>
              <button
                type="button"
                class="proud-item-slot-btn proud-item-slot-filled"
                @click="openProudItemList(idx)"
              >
                <span class="proud-item-slot-rank">#{{ idx + 1 }}</span>
                <img
                  :src="`./img/type/icon${row.data.iconTypeId}.png`"
                  height="22"
                  width="22"
                  alt=""
                />
                <span class="proud-item-slot-name">{{ getItemName(row.data) }}</span>
                <span v-if="formatProudItemMeta(row)" class="caption text--secondary">
                  {{ formatProudItemMeta(row) }}
                </span>
              </button>
              <div class="proud-item-order">
                <v-btn
                  icon
                  x-small
                  :disabled="idx === 0"
                  :aria-label="$t('Database.自慢装備を上へ')"
                  @click="moveProudItem(idx, -1)"
                >
                  <v-icon small>mdi-chevron-up</v-icon>
                </v-btn>
                <v-btn
                  icon
                  x-small
                  :disabled="idx === cardProudRows.length - 1"
                  :aria-label="$t('Database.自慢装備を下へ')"
                  @click="moveProudItem(idx, 1)"
                >
                  <v-icon small>mdi-chevron-down</v-icon>
                </v-btn>
              </div>
              <v-btn
                icon
                small
                @click="clearProudItem(idx)"
              >
                <v-icon small>mdi-close</v-icon>
              </v-btn>
            </div>
          </draggable>
          <div
            v-for="slotIndex in proudEmptySlotCount"
            :key="`proud_empty_${slotIndex}`"
            class="proud-item-slot"
          >
            <span class="proud-item-drag proud-item-drag-spacer" />
            <button
              type="button"
              class="proud-item-slot-btn"
              @click="openProudItemList(cardProudRows.length + slotIndex - 1)"
            >
              <span class="proud-item-slot-rank">#{{ cardProudRows.length + slotIndex }}</span>
              <span class="caption text--secondary">{{ $t('Database.自慢装備未選択') }}</span>
            </button>
          </div>
        </v-card-text>
        <v-divider />
        <v-card-actions class="pa-3">
          <v-spacer />
          <v-btn color="primary" depressed @click="proudItemDialog = false">
            {{ $t('Common.閉じる') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog
      v-model="proudItemListDialog"
      transition="scroll-x-transition"
      :width="proudItemDialogWidth"
      :fullscreen="isMobile"
    >
      <item-list
        v-if="proudItemListDialog"
        ref="proudItemList"
        :handle-equip-item="onProudItemPicked"
        :handle-close="closeProudItemList"
        :handle-change-width="changeProudItemDialogWidth"
      />
    </v-dialog>

    <!-- 統計カード拡大表示モーダル -->
    <v-dialog v-model="expandedCardDialog" fullscreen hide-overlay transition="fade-transition">
      <div
        class="expanded-card-backdrop"
        @click.self="expandedCardDialog = false"
        @keydown.esc="expandedCardDialog = false"
      >
        <v-btn
          fab
          small
          dark
          class="expanded-card-close-btn"
          @click.stop="expandedCardDialog = false"
        >
          <v-icon>mdi-close</v-icon>
        </v-btn>
        <img
          v-if="expandedCardUrl"
          :src="expandedCardUrl"
          class="expanded-card-img"
          alt=""
        />
      </div>
    </v-dialog>
  </div>
</template>

<style scoped>
.min-width-0 {
  min-width: 0;
}
.carte-hero-card {
  position: relative;
  overflow: hidden;
  background: linear-gradient(125deg, #0b1628 0%, #12243f 56%, #162d4d 100%) !important;
  border-color: rgba(100, 181, 246, 0.3) !important;
  color: #f1f5f9 !important;
}
.hero-cutin-img {
  position: absolute;
  right: 0;
  top: 0;
  height: 150px;
  width: auto;
  opacity: 0.28;
  pointer-events: none;
}
.hero-bg-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgba(11, 22, 40, 0.94) 0%, rgba(11, 22, 40, 0.7) 58%, rgba(11, 22, 40, 0.35) 100%);
  pointer-events: none;
}
.hero-content {
  position: relative;
  z-index: 1;
}
.hero-eyebrow {
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.12em;
  color: #7dd3fc;
}
.hero-title-row {
  gap: 8px;
}
.hero-divider {
  border-color: rgba(148, 163, 184, 0.2) !important;
}
.hero-title-medal {
  display: inline-flex;
  align-items: center;
  font-size: 12px;
  font-weight: 400;
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.45);
  color: #f8fafc;
  cursor: help;
}
.medal-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  margin-right: 6px;
  flex-shrink: 0;
}
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
@media (min-width: 700px) {
  .kpi-grid {
    grid-template-columns: repeat(4, 1fr);
  }
}
.kpi-box {
  padding: 10px 12px;
  border-radius: 7px;
  background-color: rgba(10, 20, 38, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-left-width: 3px;
}
.kpi-label {
  font-size: 11px;
  color: #94a3b8;
}
.kpi-dev {
  font-size: 10px;
  color: #cbd5e1;
  white-space: nowrap;
}
.kpi-value {
  font-size: 21px;
  line-height: 1.2;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: #f8fafc;
}
.kpi-bar-track {
  height: 4px;
  border-radius: 2px;
  background-color: rgba(148, 163, 184, 0.22);
  overflow: hidden;
}
.kpi-bar-fill {
  height: 100%;
  border-radius: 2px;
}
.kpi-top-pill {
  font-size: 11px;
  font-weight: 500;
}
.kpi-pct-text {
  font-size: 10px;
  color: #94a3b8;
}
.radar-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
}
@media (min-width: 960px) {
  .radar-grid {
    grid-template-columns: 1fr 1fr;
  }
}
.compare-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
}
@media (min-width: 960px) {
  .compare-grid {
    grid-template-columns: 1fr 1fr;
  }
}
.table-scroll {
  overflow-x: auto;
}
.position-col {
  min-width: 110px;
}
.clickable-row {
  cursor: pointer;
}
.rank-cell {
  width: 30px;
}
.ship-label {
  max-width: 130px;
}
.fav-banner-wrap {
  position: relative;
  width: 112px;
  height: 28px;
}
.fav-sp-item-img {
  position: absolute;
  bottom: 0;
  right: 0;
  width: 17px;
  height: 28px;
  pointer-events: none;
}
.fav-sp-item-img.shifted-left {
  right: 15px;
}
.ship-sub-meta {
  font-size: 11px;
  line-height: 1.2;
}
.ship-sub-meta-spacer {
  visibility: hidden;
}
.compare-item-table >>> table {
  width: 100%;
}
.compare-item-name {
  width: 100%;
  max-width: 0;
  overflow: hidden;
}
.compare-item-name .d-flex {
  width: 100%;
  min-width: 0;
}
.compare-item-value {
  width: 1%;
  white-space: nowrap;
}
.mini-tag {
  font-size: 10px;
  padding: 0 4px;
  border-radius: 3px;
  background-color: rgba(33, 150, 243, 0.16);
  color: #42a5f5;
  white-space: nowrap;
}
.full-list-body {
  max-height: 62vh;
  overflow: auto;
}
/* 表ラッパー側の横スクロールだと、バーが全行の最下部にしか出ない */
.full-list-body >>> .v-data-table__wrapper {
  overflow: visible;
}
.full-list-table >>> table {
  width: 100%;
}
.full-list-name {
  width: 100%;
  max-width: 0;
  overflow: hidden;
}
.full-list-name-inner {
  min-width: 0;
}
.full-list-value {
  width: 1%;
  white-space: nowrap;
}
.full-list-table >>> thead th {
  position: sticky;
  top: 0;
  z-index: 2;
}
.share-controls-bar {
  background-color: rgba(128, 128, 128, 0.06);
}
.share-control-row {
  gap: 2px;
}
.theme-pick-btn {
  letter-spacing: 0.01em;
}
.theme-swatch {
  display: inline-block;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  border: 2px solid;
  flex-shrink: 0;
}
.share-inputs-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}
.share-control-select {
  flex: 1 1 240px;
  max-width: 240px;
  min-width: 220px;
}
.share-control-name {
  flex: 1 1 260px;
  max-width: 260px;
  min-width: 220px;
}
.share-control-title-btn {
  flex: 0 0 auto;
}
.card-title-dialog-body {
  max-height: 62vh;
}
.card-title-dialog-mobile {
  height: 100%;
}
.card-title-dialog-mobile .card-title-dialog-body {
  max-height: none;
  flex: 1 1 auto;
  min-height: 0;
}
.card-title-selected-block {
  margin-bottom: 14px;
  padding-bottom: 12px;
  border-bottom: 1px dashed rgba(128, 128, 128, 0.28);
}
.card-title-selected-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.card-title-selected-chip {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  padding: 5px 8px;
  border: 1px solid rgba(33, 150, 243, 0.7);
  border-radius: 999px;
  background-color: rgba(33, 150, 243, 0.1);
  cursor: pointer;
  font-size: 12.5px;
  line-height: 1.2;
}
.card-title-group + .card-title-group {
  margin-top: 14px;
}
.card-title-option-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
}
@media (min-width: 700px) {
  .card-title-option-grid {
    grid-template-columns: 1fr 1fr;
  }
}
.card-title-option {
  display: flex;
  align-items: flex-start;
  width: 100%;
  text-align: left;
  padding: 10px 10px;
  border: 1px solid rgba(128, 128, 128, 0.28);
  border-radius: 8px;
  background: transparent;
  cursor: pointer;
}
.card-title-option-selected {
  border-color: rgba(33, 150, 243, 0.7);
  background-color: rgba(33, 150, 243, 0.1);
}
.card-title-option-disabled {
  opacity: 0.48;
  cursor: not-allowed;
}
.card-title-option-check {
  margin-right: 8px;
  margin-top: 1px;
}
.card-title-option-text {
  min-width: 0;
  flex: 1;
}
.card-title-option-name {
  font-size: 13px;
  font-weight: 500;
  line-height: 1.3;
}
.share-expand-favorites {
  display: flex;
  align-items: center;
}
.share-expand-favorites >>> .v-input--checkbox {
  margin-top: 0;
  padding-top: 0;
}
.share-expand-favorites >>> .v-label {
  font-size: 13px;
}
.share-dialog-scroll {
  overflow-x: auto;
}
.share-card {
  position: relative;
  width: 960px;
  height: 540px;
  margin: 0 auto;
  padding: 14px 20px 14px;
  box-sizing: border-box;
  overflow: hidden;
  border-radius: 10px;
  display: flex;
  flex-direction: column;
  color: #f1f5f9;
  border: 1px solid rgba(148, 163, 184, 0.3);
}
.card-grid-bg {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.035) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.035) 1px, transparent 1px);
  background-size: 28px 28px;
}
.corner-bracket {
  position: absolute;
  width: 12px;
  height: 12px;
  pointer-events: none;
}
.corner-tl {
  top: 6px;
  left: 6px;
  border-top: 2px solid;
  border-left: 2px solid;
}
.corner-tr {
  top: 6px;
  right: 6px;
  border-top: 2px solid;
  border-right: 2px solid;
}
.corner-bl {
  bottom: 6px;
  left: 6px;
  border-bottom: 2px solid;
  border-left: 2px solid;
}
.corner-br {
  bottom: 6px;
  right: 6px;
  border-bottom: 2px solid;
  border-right: 2px solid;
}
.share-card-header {
  position: relative;
  z-index: 1;
  min-height: 48px;
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  border-bottom: 1px solid;
  padding-bottom: 6px;
  margin-bottom: 8px;
}
.share-card-head-left {
  flex: 1 1 0;
  min-width: 0;
  overflow: hidden;
}
.share-card-eyebrow {
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.1em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.share-card-title-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-top: 1px;
  min-width: 0;
  overflow: hidden;
}
.share-card-title {
  display: block;
  flex: 0 1 auto;
  min-width: 0;
  font-size: 20px;
  line-height: 1.15;
  font-weight: 500;
  letter-spacing: 0.04em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.share-card-title-sub {
  flex: 0 0 auto;
  font-size: 11px;
  font-weight: 400;
  white-space: nowrap;
}
.share-card-badges {
  flex: 0 0 auto;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 5px;
  max-width: 490px;
}
.share-badge {
  display: inline-flex;
  align-items: center;
  font-size: 11px;
  font-weight: 400;
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid rgba(144, 202, 249, 0.55);
  white-space: nowrap;
}
.share-card-body {
  position: relative;
  z-index: 1;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  display: grid;
  grid-template-columns: 216px 1fr 276px;
  gap: 14px;
}
.flagship-panel {
  border-radius: 8px;
  border: 1px solid;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  height: 100%;
}
.flagship-frame {
  position: relative;
  width: 214px;
  height: 318px;
  flex-shrink: 0;
  overflow: hidden;
  display: flex;
  align-items: flex-start;
  justify-content: center;
}
.flagship-card-img {
  display: block;
}
.flagship-tag {
  position: absolute;
  top: 7px;
  left: 7px;
  font-size: 9px;
  font-weight: 500;
  letter-spacing: 0.1em;
  padding: 2px 7px;
  border-radius: 4px;
  border: 1px solid;
}
.flagship-fade {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 30px;
}
.flagship-plate {
  flex: 1;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 0;
}
.flagship-name {
  font-size: 14px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.flagship-lv-pill {
  font-size: 11px;
  font-weight: 500;
  padding: 1px 6px;
  border-radius: 4px;
  border: 1px solid;
  white-space: nowrap;
  margin-left: 6px;
}
.flagship-tags-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  max-height: 22px;
  overflow: hidden;
}
.flagship-mini-tag {
  font-size: 10px;
  font-weight: 400;
  padding: 1px 5px;
  border-radius: 3px;
  white-space: nowrap;
}
.flagship-foot-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 10px;
}
.flagship-score-val {
  font-size: 12px;
  font-weight: 500;
}
.share-center-col {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  height: 100%;
}
.share-kpi-list {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.share-kpi-item {
  border: 1px solid;
  border-left-width: 3px;
  border-radius: 7px;
  padding: 5px 9px;
}
.share-kpi-label {
  font-size: 10px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.share-kpi-val {
  font-size: 15px;
  line-height: 1.2;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  margin-top: 1px;
}
.share-kpi-top {
  font-size: 10px;
  font-weight: 500;
  white-space: nowrap;
}
.share-kpi-bar-track {
  height: 3px;
  border-radius: 2px;
  margin-top: 4px;
  overflow: hidden;
}
.share-kpi-bar-fill {
  height: 100%;
  border-radius: 2px;
}
.share-summary-strip {
  border: 1px solid;
  border-radius: 6px;
  padding: 4px 9px;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}
.summary-strip-cell {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.strip-label {
  font-size: 9px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.strip-val {
  font-size: 12px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}
.share-list-panel {
  flex: 1;
  min-height: 0;
  border: 1px solid;
  border-radius: 7px;
  padding: 6px 10px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.share-list-rows {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-around;
}
.share-list-panel-expanded .share-list-rows {
  justify-content: space-evenly;
}
.share-section-title {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.03em;
  margin-bottom: 4px;
}
.share-proud-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 0px 8px 8px;
  gap: 6px;
}
.share-proud-empty-main {
  color: #e53935;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 0.02em;
}
.share-proud-empty-hint {
  font-size: 11px;
  font-weight: 400;
  line-height: 1.4;
  max-width: 92%;
}
.proud-item-slot {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 8px;
}
.proud-item-drag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 42px;
  border: 0;
  background: transparent;
  color: rgba(128, 128, 128, 0.9);
  cursor: grab;
  flex-shrink: 0;
}
.proud-item-drag:active {
  cursor: grabbing;
}
.proud-item-drag-spacer {
  cursor: default;
}
.proud-item-slot-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  text-align: left;
  padding: 10px 10px;
  border: 1px solid rgba(128, 128, 128, 0.28);
  border-radius: 8px;
  background: transparent;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;
}
.proud-item-slot-btn:hover,
.proud-item-slot-btn:focus-visible {
  border-color: rgba(33, 150, 243, 0.85);
  background-color: rgba(33, 150, 243, 0.12);
  box-shadow: 0 0 0 1px rgba(33, 150, 243, 0.18);
  transform: translateY(-1px);
  outline: none;
}
.proud-item-slot-filled {
  background-color: rgba(33, 150, 243, 0.05);
}
.proud-item-slot-ghost {
  opacity: 0.45;
}
.proud-item-order {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
}
.proud-item-slot-rank {
  font-size: 12px;
  font-weight: 500;
  width: 22px;
  flex-shrink: 0;
}
.proud-item-slot-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
}
.share-ship-row {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 22px;
  font-size: 12px;
}
.share-item-row {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  font-size: 12px;
}
.share-banner-wrap {
  position: relative;
  width: 80px;
  height: 20px;
  border-radius: 2px;
  overflow: hidden;
  flex-shrink: 0;
}
.share-banner-img {
  display: block;
  border-radius: 2px;
  flex-shrink: 0;
}
.share-sp-item-img {
  position: absolute;
  bottom: 0;
  right: 0;
  width: 12px;
  height: 20px;
  pointer-events: none;
}
.share-sp-item-img.shifted-left {
  right: 11px;
}
.share-rank {
  width: 18px;
  font-size: 11px;
  font-weight: 500;
  flex-shrink: 0;
}
.share-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 400;
}
.share-count-sub {
  font-size: 10px;
  white-space: nowrap;
}
.share-proud-star,
.share-proud-count {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
  text-align: right;
}
.share-proud-star {
  width: 2.6em;
}
.share-proud-count {
  width: 2.0em;
}
.share-proud-total {
  flex-shrink: 0;
  width: 3.6em;
  font-size: 10px;
  font-weight: 400;
  white-space: nowrap;
  text-align: right;
}
.share-meta {
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
}
.share-right-col {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  height: 100%;
}
.share-radar-panel {
  border: 1px solid;
  border-radius: 7px;
  padding: 6px 10px 5px;
  height: 256px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
}
.share-radar-wrap {
  height: 196px;
}
.share-radar-legend {
  display: flex;
  justify-content: center;
  gap: 10px;
  font-size: 10px;
  margin-top: 2px;
}
.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.legend-swatch {
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 2px;
}
.legend-dash {
  display: inline-block;
  width: 11px;
  height: 0;
}
.legend-med {
  border-top: 2px dashed rgb(255, 167, 38);
}
.legend-top10 {
  border-top: 2px dotted rgb(186, 104, 200);
}
.share-type-panel {
  flex: 1;
  border: 1px solid;
  border-radius: 7px;
  padding: 7px 10px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 0;
}
.share-type-row {
  margin-bottom: 2px;
}
.share-type-labels {
  font-size: 11px;
}
.share-type-name {
  font-weight: 400;
}
.share-type-avg {
  font-size: 9px;
}
.share-type-val {
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}
.share-type-bar-track {
  height: 4px;
  border-radius: 2px;
  margin-top: 2px;
  overflow: hidden;
}
.share-type-bar-fill {
  height: 100%;
  border-radius: 2px;
}
.share-card-footer {
  position: relative;
  z-index: 1;
  height: 22px;
  flex-shrink: 0;
  margin-top: 8px;
  padding-top: 5px;
  border-top: 1px solid;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 10px;
}
.expanded-card-backdrop {
  position: relative;
  width: 100vw;
  height: 100vh;
  padding: 16px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: rgba(10, 14, 24, 0.92);
  overflow: hidden;
}
.expanded-card-img {
  display: block;
  flex: 0 1 auto;
  min-width: 0;
  min-height: 0;
  width: auto;
  height: auto;
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border-radius: 10px;
  box-shadow: 0 12px 48px rgba(0, 0, 0, 0.65);
}
.expanded-card-close-btn {
  position: fixed;
  top: 14px;
  right: 14px;
  z-index: 2;
  background-color: rgba(15, 23, 42, 0.78) !important;
  border: 1px solid rgba(255, 255, 255, 0.25);
}
</style>

<script lang="ts">
import Vue, { PropType } from 'vue';
import html2canvas from 'html2canvas';
import Const from '@/classes/const';
import Convert from '@/classes/convert';
import Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import ShipStock from '@/classes/fleet/shipStock';
import Item from '@/classes/item/item';
import ItemMaster from '@/classes/item/itemMaster';
import ItemStock from '@/classes/item/itemStock';
import SiteSetting, {
  CARD_PROUD_ITEM_LIMIT,
  CardProudItemPick,
  restoreCardProudItems,
} from '@/classes/siteSetting';
import ItemList from '@/components/item/ItemList.vue';
import draggable from 'vuedraggable';
import { AnalyzeResultV2 } from '@/classes/saveData/userStockShare';
import {
  AdmiralProfileResult,
  AdmiralTitleBadge,
  appendDistinctFormSuffix,
  computeAdmiralProfile,
  computeItemComparisons,
  computeShipComparisons,
  FavoriteShipRow,
  getChipColor,
  getTopPercentColor,
  ItemComparisonRow,
  OverallMetricComparison,
} from '@/classes/fleet/fleetStaticsHelper';
import StaticsRadarChart, { StaticsRadarDataset } from './StaticsRadarChart.vue';

/** 艦娘名ガチ勢・艦娘名推し・艦型推し。他の称号とは別行に出す */
const SHIP_FAN_TITLE_KEYS = new Set(['称号_単艦ガチ勢', '称号_艦娘推し', '称号_艦型推し']);

function splitShipFanTitleRows(titles: AdmiralTitleBadge[]): AdmiralTitleBadge[][] {
  const general: AdmiralTitleBadge[] = [];
  const fan: AdmiralTitleBadge[] = [];
  for (let i = 0; i < titles.length; i += 1) {
    const title = titles[i];
    if (SHIP_FAN_TITLE_KEYS.has(title.key)) fan.push(title);
    else general.push(title);
  }
  const rows: AdmiralTitleBadge[][] = [];
  if (general.length) rows.push(general);
  if (fan.length) rows.push(fan);
  return rows;
}

type FullListKind =
  | 'favorites'
  | 'expRanking'
  | 'deviations'
  | 'expDeviations'
  | 'rareShips'
  | 'missingShips'
  | 'rareItems'
  | 'rareMaxItems'
  | 'missingItems'
  | 'underRemodeled';

interface FullRowItem {
  rank: number;
  name: string;
  imgId: number;
  isShip: boolean;
  subText?: string;
  cells: string[];
  detailMode: 'orig' | 'ship' | 'item';
  detailId: number;
  detailLevel?: number;
}

interface FullListColumn {
  key: string;
  header: string;
}

interface CardProudItemRow {
  id: number;
  remodel: number;
  data: ItemMaster;
  ownedCount: number;
  ownedTotal: number;
}

type CardThemeKey = 'naval' | 'gold' | 'sakura' | 'azure' | 'ivory' | 'blossom' | 'emerald' | 'mint' | 'slate' | 'silver';

interface CardThemePalette {
  key: CardThemeKey;
  labelKey: string;
  isLight: boolean;
  swatchBg: string;
  swatchAccent: string;
  bg: string;
  bgColor: string;
  accent: string;
  border: string;
  panelBg: string;
  tagBg: string;
  tagText: string;
  textPrimary: string;
  textMuted: string;
  textSubtle: string;
  gridLine: string;
  trackBg: string;
  pillBg: string;
  flagshipFrameBg: string;
  flagshipFade: string;
  radarLine: string;
  radarFill: string;
  radarLabel: string;
  radarGrid: string;
  radarMedColor: string;
  radarMedFill: string;
  radarTop10Color: string;
  radarTop10Fill: string;
}

const CARD_THEME_ORDER: CardThemeKey[] = ['naval', 'gold', 'sakura', 'emerald', 'azure', 'ivory', 'blossom', 'mint', 'slate', 'silver'];

const CARD_THEMES: Record<CardThemeKey, CardThemePalette> = {
  naval: {
    key: 'naval',
    labelKey: 'テーマ_ネイビー',
    isLight: false,
    swatchBg: '#0f213b',
    swatchAccent: '#38bdf8',
    bg: 'linear-gradient(135deg, #07101f 0%, #0f213b 52%, #132c4c 100%)',
    bgColor: '#07101f',
    accent: '#38bdf8',
    border: 'rgba(125, 211, 252, 0.28)',
    panelBg: 'rgba(10, 21, 39, 0.78)',
    tagBg: 'rgba(56, 189, 248, 0.18)',
    tagText: '#bae6fd',
    textPrimary: '#f8fafc',
    textMuted: 'rgba(241, 245, 249, 0.7)',
    textSubtle: 'rgba(241, 245, 249, 0.55)',
    gridLine: 'rgba(255, 255, 255, 0.035)',
    trackBg: 'rgba(255, 255, 255, 0.12)',
    pillBg: 'rgba(7, 13, 24, 0.82)',
    flagshipFrameBg: 'radial-gradient(ellipse at 50% 38%, rgba(56, 189, 248, 0.18) 0%, rgba(7, 13, 24, 0.25) 72%, rgba(7, 13, 24, 0.72) 100%)',
    flagshipFade: 'linear-gradient(transparent, rgba(8, 14, 26, 0.92))',
    radarLine: 'rgb(56, 189, 248)',
    radarFill: 'rgba(56, 189, 248, 0.28)',
    radarLabel: 'rgba(226, 232, 240, 0.94)',
    radarGrid: 'rgba(148, 163, 184, 0.22)',
    radarMedColor: 'rgb(255, 167, 38)',
    radarMedFill: 'rgba(255, 167, 38, 0.08)',
    radarTop10Color: 'rgb(186, 104, 200)',
    radarTop10Fill: 'rgba(186, 104, 200, 0.05)',
  },
  gold: {
    key: 'gold',
    labelKey: 'テーマ_ゴールド',
    isLight: false,
    swatchBg: '#241b10',
    swatchAccent: '#f5c469',
    bg: 'linear-gradient(135deg, #120e09 0%, #241b10 52%, #2f2313 100%)',
    bgColor: '#120e09',
    accent: '#f5c469',
    border: 'rgba(245, 196, 105, 0.34)',
    panelBg: 'rgba(24, 18, 11, 0.8)',
    tagBg: 'rgba(245, 196, 105, 0.2)',
    tagText: '#fde68a',
    textPrimary: '#f8fafc',
    textMuted: 'rgba(245, 236, 220, 0.72)',
    textSubtle: 'rgba(245, 236, 220, 0.55)',
    gridLine: 'rgba(245, 196, 105, 0.04)',
    trackBg: 'rgba(255, 255, 255, 0.12)',
    pillBg: 'rgba(18, 14, 9, 0.82)',
    flagshipFrameBg: 'radial-gradient(ellipse at 50% 38%, rgba(245, 196, 105, 0.2) 0%, rgba(18, 14, 9, 0.28) 72%, rgba(18, 14, 9, 0.74) 100%)',
    flagshipFade: 'linear-gradient(transparent, rgba(18, 14, 9, 0.92))',
    radarLine: 'rgb(245, 196, 105)',
    radarFill: 'rgba(245, 196, 105, 0.26)',
    radarLabel: 'rgba(245, 236, 220, 0.94)',
    radarGrid: 'rgba(245, 196, 105, 0.2)',
    radarMedColor: 'rgb(255, 167, 38)',
    radarMedFill: 'rgba(255, 167, 38, 0.08)',
    radarTop10Color: 'rgb(186, 104, 200)',
    radarTop10Fill: 'rgba(186, 104, 200, 0.05)',
  },
  sakura: {
    key: 'sakura',
    labelKey: 'テーマ_サクラ',
    isLight: false,
    swatchBg: '#231438',
    swatchAccent: '#f48fb1',
    bg: 'linear-gradient(135deg, #130c1f 0%, #231438 54%, #2d1846 100%)',
    bgColor: '#130c1f',
    accent: '#f48fb1',
    border: 'rgba(244, 143, 177, 0.34)',
    panelBg: 'rgba(24, 14, 38, 0.8)',
    tagBg: 'rgba(244, 143, 177, 0.2)',
    tagText: '#fce4ec',
    textPrimary: '#f8fafc',
    textMuted: 'rgba(248, 232, 244, 0.72)',
    textSubtle: 'rgba(248, 232, 244, 0.55)',
    gridLine: 'rgba(244, 143, 177, 0.04)',
    trackBg: 'rgba(255, 255, 255, 0.12)',
    pillBg: 'rgba(19, 12, 31, 0.82)',
    flagshipFrameBg: 'radial-gradient(ellipse at 50% 38%, rgba(244, 143, 177, 0.2) 0%, rgba(19, 12, 31, 0.28) 72%, rgba(19, 12, 31, 0.74) 100%)',
    flagshipFade: 'linear-gradient(transparent, rgba(19, 12, 31, 0.92))',
    radarLine: 'rgb(244, 143, 177)',
    radarFill: 'rgba(244, 143, 177, 0.28)',
    radarLabel: 'rgba(248, 232, 244, 0.94)',
    radarGrid: 'rgba(244, 143, 177, 0.2)',
    radarMedColor: 'rgb(255, 167, 38)',
    radarMedFill: 'rgba(255, 167, 38, 0.08)',
    radarTop10Color: 'rgb(186, 104, 200)',
    radarTop10Fill: 'rgba(186, 104, 200, 0.05)',
  },
  azure: {
    key: 'azure',
    labelKey: 'テーマ_アズール',
    isLight: true,
    swatchBg: '#e0f2fe',
    swatchAccent: '#0284c7',
    bg: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 52%, #dbeafe 100%)',
    bgColor: '#f0f9ff',
    accent: '#0284c7',
    border: 'rgba(2, 132, 199, 0.26)',
    panelBg: 'rgba(255, 255, 255, 0.88)',
    tagBg: 'rgba(2, 132, 199, 0.12)',
    tagText: '#0369a1',
    textPrimary: '#0f172a',
    textMuted: '#475569',
    textSubtle: '#64748b',
    gridLine: 'rgba(2, 132, 199, 0.06)',
    trackBg: 'rgba(15, 23, 42, 0.1)',
    pillBg: 'rgba(255, 255, 255, 0.94)',
    flagshipFrameBg: 'radial-gradient(ellipse at 50% 35%, #ffffff 0%, #e0f2fe 70%, #bae6fd 100%)',
    flagshipFade: 'linear-gradient(transparent, rgba(255, 255, 255, 0.96))',
    radarLine: 'rgb(2, 132, 199)',
    radarFill: 'rgba(2, 132, 199, 0.22)',
    radarLabel: 'rgba(15, 23, 42, 0.88)',
    radarGrid: 'rgba(15, 23, 42, 0.15)',
    radarMedColor: 'rgb(234, 88, 12)',
    radarMedFill: 'rgba(234, 88, 12, 0.07)',
    radarTop10Color: 'rgb(147, 51, 234)',
    radarTop10Fill: 'rgba(147, 51, 234, 0.04)',
  },
  ivory: {
    key: 'ivory',
    labelKey: 'テーマ_アイボリー',
    isLight: true,
    swatchBg: '#f7f1e3',
    swatchAccent: '#9a5b13',
    bg: 'linear-gradient(135deg, #fdfbf7 0%, #f7f1e3 54%, #efe6d5 100%)',
    bgColor: '#fdfbf7',
    accent: '#9a5b13',
    border: 'rgba(154, 91, 19, 0.28)',
    panelBg: 'rgba(255, 253, 248, 0.9)',
    tagBg: 'rgba(154, 91, 19, 0.12)',
    tagText: '#78350f',
    textPrimary: '#1c1917',
    textMuted: '#57534e',
    textSubtle: '#78716c',
    gridLine: 'rgba(120, 53, 15, 0.055)',
    trackBg: 'rgba(28, 25, 23, 0.11)',
    pillBg: 'rgba(255, 253, 248, 0.94)',
    flagshipFrameBg: 'radial-gradient(ellipse at 50% 35%, #ffffff 0%, #f5ebd6 70%, #e7d5b4 100%)',
    flagshipFade: 'linear-gradient(transparent, rgba(255, 253, 248, 0.96))',
    radarLine: 'rgb(180, 83, 9)',
    radarFill: 'rgba(180, 83, 9, 0.2)',
    radarLabel: 'rgba(28, 25, 23, 0.88)',
    radarGrid: 'rgba(120, 53, 15, 0.15)',
    radarMedColor: 'rgb(217, 119, 6)',
    radarMedFill: 'rgba(217, 119, 6, 0.07)',
    radarTop10Color: 'rgb(147, 51, 234)',
    radarTop10Fill: 'rgba(147, 51, 234, 0.04)',
  },
  blossom: {
    key: 'blossom',
    labelKey: 'テーマ_ブロッサム',
    isLight: true,
    swatchBg: '#fce7f3',
    swatchAccent: '#be185d',
    bg: 'linear-gradient(135deg, #fff5f8 0%, #fce7f3 54%, #f5e1f7 100%)',
    bgColor: '#fff5f8',
    accent: '#be185d',
    border: 'rgba(190, 24, 93, 0.25)',
    panelBg: 'rgba(255, 255, 255, 0.88)',
    tagBg: 'rgba(219, 39, 119, 0.11)',
    tagText: '#9d174d',
    textPrimary: '#2e1025',
    textMuted: '#6b445c',
    textSubtle: '#835a73',
    gridLine: 'rgba(190, 24, 93, 0.05)',
    trackBg: 'rgba(46, 16, 37, 0.1)',
    pillBg: 'rgba(255, 255, 255, 0.94)',
    flagshipFrameBg: 'radial-gradient(ellipse at 50% 35%, #ffffff 0%, #fce7f3 70%, #fbcfe8 100%)',
    flagshipFade: 'linear-gradient(transparent, rgba(255, 255, 255, 0.96))',
    radarLine: 'rgb(219, 39, 119)',
    radarFill: 'rgba(219, 39, 119, 0.22)',
    radarLabel: 'rgba(46, 16, 37, 0.88)',
    radarGrid: 'rgba(190, 24, 93, 0.14)',
    radarMedColor: 'rgb(234, 88, 12)',
    radarMedFill: 'rgba(234, 88, 12, 0.07)',
    radarTop10Color: 'rgb(147, 51, 234)',
    radarTop10Fill: 'rgba(147, 51, 234, 0.04)',
  },
  emerald: {
    key: 'emerald',
    labelKey: 'テーマ_エメラルド',
    isLight: false,
    swatchBg: '#0d1b13',
    swatchAccent: '#68ad88',
    bg: 'linear-gradient(135deg, #060d09 0%, #0d1b13 52%, #13271c 100%)',
    bgColor: '#060d09',
    accent: '#68ad88',
    border: 'rgba(104, 173, 136, 0.28)',
    panelBg: 'rgba(8, 18, 13, 0.82)',
    tagBg: 'rgba(104, 173, 136, 0.16)',
    tagText: '#c2e3d0',
    textPrimary: '#f8fafc',
    textMuted: 'rgba(232, 240, 235, 0.72)',
    textSubtle: 'rgba(232, 240, 235, 0.55)',
    gridLine: 'rgba(104, 173, 136, 0.035)',
    trackBg: 'rgba(255, 255, 255, 0.12)',
    pillBg: 'rgba(6, 13, 9, 0.84)',
    flagshipFrameBg: 'radial-gradient(ellipse at 50% 38%, rgba(104, 173, 136, 0.14) 0%, rgba(6, 13, 9, 0.28) 72%, rgba(6, 13, 9, 0.76) 100%)',
    flagshipFade: 'linear-gradient(transparent, rgba(6, 13, 9, 0.92))',
    radarLine: 'rgb(104, 173, 136)',
    radarFill: 'rgba(104, 173, 136, 0.24)',
    radarLabel: 'rgba(232, 240, 235, 0.94)',
    radarGrid: 'rgba(148, 168, 156, 0.2)',
    radarMedColor: 'rgb(255, 167, 38)',
    radarMedFill: 'rgba(255, 167, 38, 0.08)',
    radarTop10Color: 'rgb(186, 104, 200)',
    radarTop10Fill: 'rgba(186, 104, 200, 0.05)',
  },
  mint: {
    key: 'mint',
    labelKey: 'テーマ_ミント',
    isLight: true,
    swatchBg: '#d1fae5',
    swatchAccent: '#047857',
    bg: 'linear-gradient(135deg, #f2fcf7 0%, #e1f7ec 52%, #d4f1e4 100%)',
    bgColor: '#f2fcf7',
    accent: '#047857',
    border: 'rgba(4, 120, 87, 0.25)',
    panelBg: 'rgba(255, 255, 255, 0.88)',
    tagBg: 'rgba(5, 150, 105, 0.11)',
    tagText: '#065f46',
    textPrimary: '#052e23',
    textMuted: '#3b5e54',
    textSubtle: '#4c7166',
    gridLine: 'rgba(4, 120, 87, 0.055)',
    trackBg: 'rgba(5, 46, 35, 0.1)',
    pillBg: 'rgba(255, 255, 255, 0.94)',
    flagshipFrameBg: 'radial-gradient(ellipse at 50% 35%, #ffffff 0%, #d1fae5 70%, #a7f3d0 100%)',
    flagshipFade: 'linear-gradient(transparent, rgba(255, 255, 255, 0.96))',
    radarLine: 'rgb(5, 150, 105)',
    radarFill: 'rgba(5, 150, 105, 0.22)',
    radarLabel: 'rgba(5, 46, 35, 0.88)',
    radarGrid: 'rgba(4, 120, 87, 0.15)',
    radarMedColor: 'rgb(234, 88, 12)',
    radarMedFill: 'rgba(234, 88, 12, 0.07)',
    radarTop10Color: 'rgb(147, 51, 234)',
    radarTop10Fill: 'rgba(147, 51, 234, 0.04)',
  },
  slate: {
    key: 'slate',
    labelKey: 'テーマ_スレート',
    isLight: false,
    swatchBg: '#141920',
    swatchAccent: '#cbd5e1',
    bg: 'linear-gradient(135deg, #090c10 0%, #141920 52%, #1d242e 100%)',
    bgColor: '#090c10',
    accent: '#cbd5e1',
    border: 'rgba(203, 213, 225, 0.25)',
    panelBg: 'rgba(11, 15, 20, 0.82)',
    tagBg: 'rgba(203, 213, 225, 0.14)',
    tagText: '#e2e8f0',
    textPrimary: '#f8fafc',
    textMuted: 'rgba(226, 232, 240, 0.72)',
    textSubtle: 'rgba(226, 232, 240, 0.55)',
    gridLine: 'rgba(226, 232, 240, 0.035)',
    trackBg: 'rgba(255, 255, 255, 0.12)',
    pillBg: 'rgba(9, 12, 16, 0.84)',
    flagshipFrameBg: 'radial-gradient(ellipse at 50% 38%, rgba(203, 213, 225, 0.13) 0%, rgba(9, 12, 16, 0.28) 72%, rgba(9, 12, 16, 0.76) 100%)',
    flagshipFade: 'linear-gradient(transparent, rgba(9, 12, 16, 0.92))',
    radarLine: 'rgb(203, 213, 225)',
    radarFill: 'rgba(203, 213, 225, 0.22)',
    radarLabel: 'rgba(226, 232, 240, 0.94)',
    radarGrid: 'rgba(148, 163, 184, 0.22)',
    radarMedColor: 'rgb(255, 167, 38)',
    radarMedFill: 'rgba(255, 167, 38, 0.08)',
    radarTop10Color: 'rgb(186, 104, 200)',
    radarTop10Fill: 'rgba(186, 104, 200, 0.05)',
  },
  silver: {
    key: 'silver',
    labelKey: 'テーマ_シルバー',
    isLight: true,
    swatchBg: '#e2e8f0',
    swatchAccent: '#334155',
    bg: 'linear-gradient(135deg, #f8fafc 0%, #edf2f7 52%, #e2e8f0 100%)',
    bgColor: '#f8fafc',
    accent: '#334155',
    border: 'rgba(51, 65, 85, 0.24)',
    panelBg: 'rgba(255, 255, 255, 0.9)',
    tagBg: 'rgba(51, 65, 85, 0.1)',
    tagText: '#1e293b',
    textPrimary: '#0f172a',
    textMuted: '#475569',
    textSubtle: '#64748b',
    gridLine: 'rgba(51, 65, 85, 0.05)',
    trackBg: 'rgba(15, 23, 42, 0.1)',
    pillBg: 'rgba(255, 255, 255, 0.94)',
    flagshipFrameBg: 'radial-gradient(ellipse at 50% 35%, #ffffff 0%, #eef2f6 70%, #d8e0e9 100%)',
    flagshipFade: 'linear-gradient(transparent, rgba(255, 255, 255, 0.96))',
    radarLine: 'rgb(71, 85, 105)',
    radarFill: 'rgba(71, 85, 105, 0.2)',
    radarLabel: 'rgba(15, 23, 42, 0.88)',
    radarGrid: 'rgba(15, 23, 42, 0.14)',
    radarMedColor: 'rgb(234, 88, 12)',
    radarMedFill: 'rgba(234, 88, 12, 0.07)',
    radarTop10Color: 'rgb(147, 51, 234)',
    radarTop10Fill: 'rgba(147, 51, 234, 0.04)',
  },
};

export default Vue.extend({
  name: 'AdmiralCarteTab',
  components: { StaticsRadarChart, ItemList, draggable },
  props: {
    analyzeResult: { type: Object as PropType<AnalyzeResultV2>, required: true },
    shipStock: { type: Array as PropType<ShipStock[]>, required: true },
    itemStock: { type: Array as PropType<ItemStock[]>, required: true },
    shipMasterMap: { type: Map as PropType<Map<number, ShipMaster>>, required: true },
    itemMasterMap: { type: Map as PropType<Map<number, ItemMaster>>, required: true },
    origGroups: { type: Map as PropType<Map<number, ShipMaster[]>>, required: true },
    needTrans: { type: Boolean, default: false },
    isNotJapanese: { type: Boolean, default: false },
    isMobile: { type: Boolean, default: false },
    periodLabel: { type: String, default: '' },
    /** 取得前プレビュー。数値は空欄、称号は ------ にする */
    preview: { type: Boolean, default: false },
  },
  data: () => ({
    metricCategory: 'all' as 'all' | 'fleet' | 'mod' | 'item',
    deviationOrigMode: true,
    itemUseTopCohort: false,
    fullListDialog: false,
    fullListKind: 'favorites' as FullListKind,
    fullKeyword: '',
    fullPage: 1,
    fullItemsPerPage: 50,
    cardDialog: false,
    capturing: false,
    copying: false,
    expanding: false,
    expandedCardDialog: false,
    expandedCardUrl: '',
    copyStatusText: '',
    copyStatusError: false,
    cardTheme: 'naval' as CardThemeKey,
    selectedFlagshipOrigId: null as number | null,
    flagshipImgFallback: false,
    customAdmiralName: '',
    expandCardFavorites: false,
    cardTitleDialog: false,
    selectedCardTitleIds: [] as string[],
    hasCustomCardTitles: false,
    proudItemDialog: false,
    proudItemListDialog: false,
    proudItemDialogWidth: 1200,
    proudPickSlot: 0,
    cardProudItems: [] as CardProudItemPick[],
  }),
  watch: {
    fullKeyword() {
      this.fullPage = 1;
    },
    cardDialog(value: boolean) {
      if (!value) {
        this.expandedCardDialog = false;
        this.cardTitleDialog = false;
        this.proudItemDialog = false;
        this.proudItemListDialog = false;
      } else {
        this.restoreCardProudItems();
      }
    },
    itemStock() {
      this.restoreCardProudItems();
    },
    '$store.state.settingLoadCompleted': {
      handler(value: boolean) {
        if (value) this.restoreCardProudItems();
      },
    },
    flagshipDisplay(next: { master: ShipMaster } | null, prev: { master: ShipMaster } | null) {
      if (next?.master.id !== prev?.master.id) {
        this.flagshipImgFallback = false;
      }
    },
    'profile.titles': {
      immediate: true,
      handler(titles: AdmiralTitleBadge[]) {
        const validIds = new Set(titles.map((t) => t.id));
        if (this.hasCustomCardTitles) {
          const kept = this.selectedCardTitleIds.filter((id) => validIds.has(id)).slice(0, 4);
          if (kept.length > 0) {
            this.selectedCardTitleIds = kept;
            return;
          }
        }
        const hasGachi = titles.some((t) => t.key === '称号_単艦ガチ勢');
        const oshiLimit = hasGachi ? 0 : 2;
        const picked: string[] = [];
        let oshiPicked = 0;
        for (let i = 0; i < titles.length && picked.length < 4; i += 1) {
          const t = titles[i];
          if (t.key === '称号_艦娘推し') {
            if (oshiPicked < oshiLimit) {
              picked.push(t.id);
              oshiPicked += 1;
            }
          } else {
            picked.push(t.id);
          }
        }
        for (let i = 0; i < titles.length && picked.length < 4; i += 1) {
          if (!picked.includes(titles[i].id)) {
            picked.push(titles[i].id);
          }
        }
        this.selectedCardTitleIds = picked;
      },
    },
  },
  computed: {
    profile(): AdmiralProfileResult {
      return computeAdmiralProfile(
        this.shipStock,
        this.itemStock,
        this.shipMasterMap,
        this.origGroups,
        this.analyzeResult,
        this.itemMasterMap,
      );
    },
    displayTitles(): AdmiralTitleBadge[] {
      if (!this.preview) return this.profile.titles;
      if (this.profile.titles.length) return this.profile.titles.slice(0, 4);
      return [
        { id: 'preview-1', key: 'preview', reasonKey: 'preview', icon: 'mdi-crown', color: 'deep-purple' },
        { id: 'preview-2', key: 'preview', reasonKey: 'preview', icon: 'mdi-medal', color: 'indigo' },
        { id: 'preview-3', key: 'preview', reasonKey: 'preview', icon: 'mdi-star', color: 'amber' },
      ];
    },
    /** 鎮守府カルテ欄。通常称号の次の行に、艦娘ガチ勢・推し・艦型推しを出す */
    heroTitleRows(): AdmiralTitleBadge[][] {
      return splitShipFanTitleRows(this.displayTitles);
    },
    /** 表示称号の選択一覧。カード画像側の並びは cardBadges のまま */
    cardTitleGroups(): { key: string; labelKey: string; titles: AdmiralTitleBadge[] }[] {
      const general: AdmiralTitleBadge[] = [];
      const fan: AdmiralTitleBadge[] = [];
      for (let i = 0; i < this.profile.titles.length; i += 1) {
        const title = this.profile.titles[i];
        if (SHIP_FAN_TITLE_KEYS.has(title.key)) fan.push(title);
        else general.push(title);
      }
      const groups: { key: string; labelKey: string; titles: AdmiralTitleBadge[] }[] = [];
      if (general.length) groups.push({ key: 'general', labelKey: '称号グループ一般', titles: general });
      if (fan.length) groups.push({ key: 'fan', labelKey: '称号グループ艦娘', titles: fan });
      return groups;
    },
    hasMyItems(): boolean {
      return this.profile.hasItemData;
    },
    visibleMetrics(): OverallMetricComparison[] {
      const itemHiddenKeys = new Set(['itemRemodelStars', 'itemMaxRemodels', 'itemUniqueCount', 'itemRemodeledUniqueCount', 'itemTotalCount']);
      const base = this.hasMyItems
        ? this.profile.metrics
        : this.profile.metrics.filter((m) => !itemHiddenKeys.has(m.key));
      if (this.metricCategory === 'all') return base;
      const fleetKeys = new Set(['totalExp', 'shipTotal', 'lv99PlusCount', 'lv99Rate', 'avgLevel', 'uniqueOrigCount', 'multiOrigCount', 'marriageTotal']);
      const modKeys = new Set(['exSlotTotal', 'improveLuck', 'improveHp', 'improveAsw', 'maruyu', 'blueprints', 'actionReports', 'catapults']);
      const itemKeys = itemHiddenKeys;
      if (this.metricCategory === 'fleet') return base.filter((m) => fleetKeys.has(m.key));
      if (this.metricCategory === 'mod') return base.filter((m) => modKeys.has(m.key));
      return base.filter((m) => itemKeys.has(m.key));
    },
    summaryKpis(): OverallMetricComparison[] {
      const targetKeys = this.hasMyItems
        ? ['totalExp', 'marriageTotal', 'exSlotTotal', 'itemRemodelStars']
        : ['totalExp', 'shipTotal', 'marriageTotal', 'exSlotTotal'];
      return targetKeys
        .map((k) => this.profile.metrics.find((m) => m.key === k))
        .filter((v): v is OverallMetricComparison => !!v);
    },
    cardKpis(): OverallMetricComparison[] {
      const secondKey = this.analyzeResult.overall.lv99PlusCount ? 'lv99PlusCount' : 'shipTotal';
      const fourthKey = this.hasMyItems ? 'itemRemodelStars' : 'marriageTotal';
      return ['totalExp', secondKey, 'exSlotTotal', fourthKey]
        .map((k) => this.profile.metrics.find((m) => m.key === k))
        .filter((v): v is OverallMetricComparison => !!v);
    },
    cardSummaryStrip(): { label: string; value: string }[] {
      const mMap = new Map(this.profile.metrics.map((m) => [m.key, m]));
      const pick = (key: string, labelKey: string): { label: string; value: string } | null => {
        const found = mMap.get(key);
        if (!found) return null;
        return {
          label: `${this.$t(`Database.${labelKey}`)}`,
          value: this.formatMetricValue(found.value, found.decimals, found.unit),
        };
      };
      const items = [
        pick('shipTotal', '合計艦娘数'),
        pick('marriageTotal', 'ケッコン艦'),
        pick('avgLevel', '艦隊平均Lv') || pick('uniqueOrigCount', '着任艦娘数'),
        pick('blueprints', '改装設計図消費数'),
      ];
      return items.filter((v): v is { label: string; value: string } => !!v);
    },
    cardThemeOptions(): CardThemePalette[] {
      return CARD_THEME_ORDER.map((k) => CARD_THEMES[k]);
    },
    activeTheme(): CardThemePalette {
      return CARD_THEMES[this.cardTheme] || CARD_THEMES.naval;
    },
    cardRootStyle(): Record<string, string> {
      return {
        background: this.activeTheme.bg,
        borderColor: this.activeTheme.border,
        color: this.activeTheme.textPrimary,
      };
    },
    cardGridBgStyle(): Record<string, string> {
      const line = this.activeTheme.gridLine;
      return {
        backgroundImage: `linear-gradient(to right, ${line} 1px, transparent 1px), linear-gradient(to bottom, ${line} 1px, transparent 1px)`,
      };
    },
    trimmedAdmiralName(): string {
      return (this.customAdmiralName || '').trim();
    },
    cardFavoriteLimit(): number {
      return this.expandCardFavorites ? 8 : 3;
    },
    cardFavoriteRows(): FavoriteShipRow[] {
      return this.shipComp.favorites.slice(0, this.cardFavoriteLimit);
    },
    cardFavoriteTitleRank(): number {
      const shown = this.cardFavoriteRows.length;
      return shown > 0 ? shown : this.cardFavoriteLimit;
    },
    cardProudRows(): CardProudItemRow[] {
      const stockMap = new Map(this.itemStock.map((st) => [st.id, st]));
      const rows: CardProudItemRow[] = [];
      for (let i = 0; i < this.cardProudItems.length; i += 1) {
        const pick = this.cardProudItems[i];
        const master = this.itemMasterMap.get(pick.id);
        if (!master || master.isEnemyItem) continue;
        const stock = stockMap.get(pick.id);
        let ownedTotal = 0;
        if (stock) {
          for (let r = 0; r < stock.num.length; r += 1) {
            ownedTotal += stock.num[r] || 0;
          }
        }
        rows.push({
          id: pick.id,
          remodel: pick.remodel,
          data: master,
          ownedCount: stock ? (stock.num[pick.remodel] || 0) : 0,
          ownedTotal,
        });
      }
      return rows;
    },
    canExportCard(): boolean {
      return this.expandCardFavorites || this.cardProudRows.length > 0;
    },
    proudEmptySlotCount(): number {
      return Math.max(0, CARD_PROUD_ITEM_LIMIT - this.cardProudRows.length);
    },
    cardBadges(): AdmiralTitleBadge[] {
      const selected = new Set(this.selectedCardTitleIds);
      return this.profile.titles.filter((b) => selected.has(b.id)).slice(0, 4);
    },
    cardDateLabel(): string {
      return (this.analyzeResult.updatedAt || '').split(' ')[0] || '';
    },
    cardPeriodLabel(): string {
      if (this.analyzeResult.period === '365d') return 'LAST 365D';
      if (this.analyzeResult.period === '180d') return 'LAST 180D';
      return '';
    },
    canCopyImage(): boolean {
      return typeof ClipboardItem !== 'undefined' && typeof navigator !== 'undefined' && !!navigator.clipboard?.write;
    },
    flagshipSelectItems(): { origId: number; label: string; searchText: string }[] {
      const items: { origId: number; label: string; searchText: string }[] = [];
      const seen = new Set<number>();

      const pushEntry = (origId: number, master: ShipMaster, maxLevel: number, idx: number | null) => {
        if (seen.has(origId)) return;
        seen.add(origId);
        const displayName = this.getShipName(master);
        const rankPrefix = idx !== null ? `#${idx + 1} ` : '';
        const forms = this.origGroups.get(origId) || [master];
        const searchTerms = [displayName.toLowerCase()];
        for (let j = 0; j < forms.length; j += 1) {
          const f = forms[j];
          searchTerms.push(f.name.toLowerCase());
          searchTerms.push(this.getShipName(f).toLowerCase());
          if (f.yomi) searchTerms.push(f.yomi.toLowerCase());
        }
        items.push({
          origId,
          label: `${rankPrefix}${displayName} (Lv.${maxLevel})`,
          searchText: searchTerms.join(' '),
        });
      };

      for (let i = 0; i < this.shipComp.favorites.length; i += 1) {
        const f = this.shipComp.favorites[i];
        pushEntry(f.origId, f.data, f.maxLevel, i);
      }
      for (let i = 0; i < this.shipComp.expRanking.length; i += 1) {
        const e = this.shipComp.expRanking[i];
        pushEntry(e.origId, e.data, e.maxLevel, null);
      }
      return items;
    },
    isDefaultFlagship(): boolean {
      if (!this.selectedFlagshipOrigId) return true;
      return this.shipComp.favorites[0]?.origId === this.selectedFlagshipOrigId;
    },
    flagshipDisplay(): {
      master: ShipMaster;
      name: string;
      maxLevel: number;
      score: number;
      tags: string[];
    } | null {
      const favList = this.shipComp.favorites;
      const expList = this.shipComp.expRanking;
      if (!favList.length && !expList.length) return null;

      if (this.selectedFlagshipOrigId) {
        const pickedFav = favList.find((f) => f.origId === this.selectedFlagshipOrigId);
        if (pickedFav) {
          return {
            master: pickedFav.data,
            name: this.getShipName(pickedFav.data),
            maxLevel: pickedFav.maxLevel,
            score: pickedFav.score,
            tags: this.formatFavoriteTags(pickedFav, false),
          };
        }
        const pickedExp = expList.find((e) => e.origId === this.selectedFlagshipOrigId);
        if (pickedExp) {
          return {
            master: pickedExp.data,
            name: this.getShipName(pickedExp.data),
            maxLevel: pickedExp.maxLevel,
            score: 0,
            tags: pickedExp.count >= 2 ? [`${pickedExp.count}${this.$t('Database.隻')}`] : [],
          };
        }
      }

      const fallback = favList[0];
      if (fallback) {
        return {
          master: fallback.data,
          name: this.getShipName(fallback.data),
          maxLevel: fallback.maxLevel,
          score: fallback.score,
          tags: this.formatFavoriteTags(fallback, false),
        };
      }
      const topExp = expList[0];
      return {
        master: topExp.data,
        name: this.getShipName(topExp.data),
        maxLevel: topExp.maxLevel,
        score: 0,
        tags: [],
      };
    },
    heroCutinShip(): ShipMaster | null {
      return this.flagshipDisplay?.master || this.shipComp.favorites[0]?.data || null;
    },
    flagshipImgSrc(): string {
      if (!this.flagshipDisplay) return '';
      const { id } = this.flagshipDisplay.master;
      return this.flagshipImgFallback
        ? `./img/ship/card/${id}.png`
        : `./img/ship/character_up/${id}.png`;
    },
    flagshipFrameStyle(): Record<string, string> {
      return {
        background: this.activeTheme.flagshipFrameBg,
      };
    },
    cardRadarSixDatasets(): StaticsRadarDataset[] {
      return [
        {
          label: `${this.$t('Database.あなたのデータ')}`,
          data: this.profile.radarSixUser,
          borderColor: this.activeTheme.radarLine,
          backgroundColor: this.activeTheme.radarFill,
          pointRadius: 3,
        },
        {
          label: `${this.$t('Database.サーバー中央値')}`,
          data: this.profile.radarSixMedian,
          borderColor: this.activeTheme.radarMedColor,
          backgroundColor: this.activeTheme.radarMedFill,
          borderDash: [4, 4],
          pointRadius: 1.5,
        },
        {
          label: `${this.$t('Database.上位10%ライン')}`,
          data: this.profile.radarSixTop10,
          borderColor: this.activeTheme.radarTop10Color,
          backgroundColor: this.activeTheme.radarTop10Fill,
          borderDash: [2, 3],
          pointRadius: 1.5,
        },
      ];
    },
    cardTopShipTypes(): { idx: number; label: string; userShare: number; serverShare: number; barPct: number }[] {
      const rows = this.profile.shipTypeUserShares.map((userShare, idx) => ({
        idx,
        label: this.shipTypeLabels[idx] || '',
        userShare,
        serverShare: this.profile.shipTypeServerShares[idx] || 0,
      }));
      rows.sort((a, b) => b.userShare - a.userShare);
      const top3 = rows.slice(0, 3);
      const maxShare = Math.max(25, ...top3.map((r) => r.userShare));
      return top3.map((r) => ({
        ...r,
        barPct: Math.min(100, Math.round((100 * r.userShare) / maxShare)),
      }));
    },
    radarSixLabels(): string[] {
      const equipLabel = !this.preview && !this.hasMyItems
        ? `${this.$t('Database.装備改修力')} (-)`
        : `${this.$t('Database.装備改修力')}`;
      return [
        `${this.$t('Database.総経験値')}`,
        this.analyzeResult.overall.lv99PlusCount
          ? `${this.$t('Database.Lv99以上艦')}`
          : `${this.$t('Database.ケッコン艦')}`,
        `${this.$t('Database.近代化改修')}`,
        `${this.$t('Database.補強増設艦')}`,
        equipLabel,
        `${this.$t('Database.合計艦娘数')}`,
      ];
    },
    radarSixDatasets(): StaticsRadarDataset[] {
      const blank = [0, 0, 0, 0, 0, 0];
      return [
        {
          label: `${this.$t('Database.あなたのデータ')}`,
          data: this.preview ? blank : this.profile.radarSixUser,
          borderColor: 'rgb(66, 165, 245)',
          backgroundColor: 'rgba(66, 165, 245, 0.28)',
          pointRadius: 3,
        },
        {
          label: `${this.$t('Database.サーバー中央値')}`,
          data: this.preview ? blank : this.profile.radarSixMedian,
          borderColor: 'rgb(255, 167, 38)',
          backgroundColor: 'rgba(255, 167, 38, 0.08)',
          borderDash: [4, 4],
          pointRadius: 1.5,
        },
        {
          label: `${this.$t('Database.上位10%ライン')}`,
          data: this.preview ? blank : this.profile.radarSixTop10,
          borderColor: 'rgb(171, 71, 188)',
          backgroundColor: 'rgba(171, 71, 188, 0.04)',
          borderDash: [2, 3],
          pointRadius: 1.5,
        },
      ];
    },
    shipTypeLabels(): string[] {
      return Const.SHIP_TYPES_ALT2.map((t) => (this.isNotJapanese ? `${this.$t(`SType.${t.text}`)}` : t.text));
    },
    radarShipTypeDatasets(): StaticsRadarDataset[] {
      return [
        {
          label: `${this.$t('Database.あなたのデータ')}`,
          data: this.preview ? this.profile.shipTypeUserShares.map(() => 0) : this.profile.shipTypeUserShares,
          borderColor: 'rgb(38, 198, 218)',
          backgroundColor: 'rgba(38, 198, 218, 0.25)',
          pointRadius: 3,
        },
        {
          label: `${this.$t('Database.サーバー平均')}`,
          data: this.preview ? this.profile.shipTypeServerShares.map(() => 0) : this.profile.shipTypeServerShares,
          borderColor: 'rgb(255, 112, 67)',
          backgroundColor: 'rgba(255, 112, 67, 0.1)',
          borderDash: [4, 4],
          pointRadius: 2,
        },
      ];
    },
    shipTypeRadarMax(): number {
      const maxVal = Math.max(20, ...this.profile.shipTypeUserShares, ...this.profile.shipTypeServerShares);
      return Math.ceil(maxVal / 10) * 10;
    },
    shipComp() {
      return computeShipComparisons(this.shipStock, this.shipMasterMap, this.analyzeResult, {
        useOrigMode: this.deviationOrigMode,
        shipTypesFilter: null,
        includeInitial: true,
        includeIntermediate: true,
        includeFinal: true,
      });
    },
    itemComp() {
      return computeItemComparisons(
        this.itemStock,
        this.itemMasterMap,
        this.analyzeResult,
        this.itemUseTopCohort,
      );
    },
    topCohortTooltipText(): string {
      const desc = `${this.$t('Database.上位20%提督説明')}`;
      const threshold = this.analyzeResult.topCohort?.thresholdExp || 0;
      if (threshold > 0) {
        return `${desc} (${this.$t('Database.総経験値')}: ${Math.floor(threshold).toLocaleString()}+)`;
      }
      return desc;
    },
    fullListTitle(): string {
      const map: Record<FullListKind, string> = {
        favorites: '偏愛度ランキング',
        expRanking: '艦娘別合算EXP',
        deviations: '艦娘偏差値',
        expDeviations: '艦娘総EXP偏差値',
        rareShips: 'レア着任艦',
        missingShips: '未着任の定番艦',
        rareItems: '自慢のレア装備',
        rareMaxItems: '自慢の★10装備',
        missingItems: '未所持の定番装備',
        underRemodeled: '改修おすすめ装備',
      };
      return `${this.$t(`Database.${map[this.fullListKind]}`)}`;
    },
    fullListColumns(): FullListColumn[] {
      if (this.fullListKind === 'favorites') {
        return [{ key: 'score', header: 'Database.偏愛度ランキング' }];
      }
      if (this.fullListKind === 'expRanking') {
        return [{ key: 'exp', header: 'Database.合算EXP' }];
      }
      if (this.fullListKind === 'deviations') {
        return [
          { key: 'lv', header: 'Common.Lv' },
          { key: 'dev', header: 'Database.偏差値' },
        ];
      }
      if (this.fullListKind === 'expDeviations') {
        return [
          { key: 'exp', header: 'Database.合算EXP' },
          { key: 'dev', header: 'Database.偏差値' },
        ];
      }
      if (this.fullListKind === 'rareShips' || this.fullListKind === 'missingShips') {
        return [{ key: 'rate', header: 'Database.在籍率' }];
      }
      if (this.fullListKind === 'rareItems') {
        return [
          { key: 'owned', header: 'Database.所持' },
          { key: 'rate', header: 'Database.所持率' },
        ];
      }
      if (this.fullListKind === 'rareMaxItems') {
        return [
          { key: 'count', header: 'Database.個数' },
          { key: 'rate', header: 'Database.★10所持率' },
        ];
      }
      if (this.fullListKind === 'missingItems') {
        return [{ key: 'rate', header: 'Database.所持率' }];
      }
      return [{ key: 'remodel', header: 'Common.改修' }];
    },
    fullRows(): FullRowItem[] {
      if (this.fullListKind === 'favorites') {
        return this.shipComp.favorites.map((r, i) => ({
          rank: i + 1,
          name: this.getShipName(r.data),
          imgId: r.data.id,
          isShip: true,
          subText: this.preview ? '' : `Lv.${r.maxLevel}`,
          cells: [this.preview ? '' : r.score.toFixed(1)],
          detailMode: 'orig',
          detailId: r.origId,
          detailLevel: r.maxLevel,
        }));
      }
      if (this.fullListKind === 'expRanking') {
        return this.shipComp.expRanking.map((r, i) => ({
          rank: i + 1,
          name: this.getShipName(r.data),
          imgId: r.data.id,
          isShip: true,
          subText: this.formatShipListSubText(r.maxLevel, r.count),
          cells: [this.statInt(r.totalExp)],
          detailMode: 'orig',
          detailId: r.origId,
          detailLevel: r.maxLevel,
        }));
      }
      if (this.fullListKind === 'deviations') {
        return this.shipComp.deviations.map((r, i) => ({
          rank: i + 1,
          name: this.getShipName(r.data, !this.deviationOrigMode),
          imgId: r.data.id,
          isShip: true,
          cells: [this.preview ? '' : `Lv.${r.level}`, this.statNum(r.deviation, 1)],
          detailMode: this.deviationOrigMode ? 'orig' : 'ship',
          detailId: this.deviationOrigMode ? r.origId : r.data.id,
          detailLevel: r.level,
        }));
      }
      if (this.fullListKind === 'expDeviations') {
        return this.shipComp.expDeviations.map((r, i) => ({
          rank: i + 1,
          name: this.getShipName(r.data, !this.deviationOrigMode),
          imgId: r.data.id,
          isShip: true,
          subText: this.formatShipListSubText(r.maxLevel, r.count),
          cells: [this.statInt(r.totalExp), this.statNum(r.deviation, 1)],
          detailMode: this.deviationOrigMode ? 'orig' : 'ship',
          detailId: this.deviationOrigMode ? r.origId : r.data.id,
          detailLevel: r.maxLevel,
        }));
      }
      if (this.fullListKind === 'rareShips') {
        return this.shipComp.rareOwned.map((r, i) => ({
          rank: i + 1,
          name: this.getShipName(r.data),
          imgId: r.data.id,
          isShip: true,
          subText: this.preview ? '' : `Lv.${r.maxLevel}`,
          cells: [this.preview ? '' : `${r.rate.toFixed(1)}%`],
          detailMode: 'orig',
          detailId: r.origId,
          detailLevel: r.maxLevel,
        }));
      }
      if (this.fullListKind === 'missingShips') {
        return this.shipComp.missingPopular.map((r, i) => ({
          rank: i + 1,
          name: this.getShipName(r.data),
          imgId: r.data.id,
          isShip: true,
          cells: [this.preview ? '' : `${r.rate.toFixed(1)}%`],
          detailMode: 'orig',
          detailId: r.origId,
        }));
      }
      if (this.fullListKind === 'rareItems') {
        return this.itemComp.rareOwned.map((r, i) => ({
          rank: i + 1,
          name: this.getItemName(r.data),
          imgId: r.data.iconTypeId,
          isShip: false,
          cells: [this.formatRareItemOwned(r), this.formatPercentRate(this.getRareItemRate(r))],
          detailMode: 'item',
          detailId: r.data.id,
        }));
      }
      if (this.fullListKind === 'rareMaxItems') {
        return this.itemComp.rareMaxStar.map((r, i) => ({
          rank: i + 1,
          name: this.getItemName(r.data),
          imgId: r.data.iconTypeId,
          isShip: false,
          cells: [
            this.preview ? '' : `${r.ownedMaxStarCount}`,
            this.formatPercentRate(this.getRareMaxStarRate(r)),
          ],
          detailMode: 'item',
          detailId: r.data.id,
        }));
      }
      if (this.fullListKind === 'missingItems') {
        return this.itemComp.missingPopular.map((r, i) => ({
          rank: i + 1,
          name: this.getItemName(r.data),
          imgId: r.data.iconTypeId,
          isShip: false,
          cells: [this.formatPercentRate(r.gap)],
          detailMode: 'item',
          detailId: r.data.id,
        }));
      }
      return this.itemComp.underRemodeled.map((r, i) => ({
        rank: i + 1,
        name: this.getItemName(r.data),
        imgId: r.data.iconTypeId,
        isShip: false,
        cells: [this.preview ? '' : this.getUnderRemodeledTargetText(r)],
        detailMode: 'item',
        detailId: r.data.id,
      }));
    },
    filteredFullRows(): FullRowItem[] {
      const kw = (this.fullKeyword || '').trim().toLowerCase();
      if (!kw) return this.fullRows;
      return this.fullRows.filter((r) => r.name.toLowerCase().includes(kw));
    },
    fullPageCount(): number {
      return Math.max(1, Math.ceil(this.filteredFullRows.length / this.fullItemsPerPage));
    },
    pagedFullRows(): FullRowItem[] {
      const start = (this.fullPage - 1) * this.fullItemsPerPage;
      return this.filteredFullRows.slice(start, start + this.fullItemsPerPage);
    },
  },
  mounted() {
    this.restoreCardProudItems();
  },
  beforeDestroy() {
    this.revokeExpandedCardUrl();
  },
  methods: {
    formatMetricValue(val: number, decimals = 0, unit = ''): string {
      if (this.preview) return '';
      if (decimals > 0) {
        return `${val.toFixed(decimals)}${unit}`;
      }
      return `${Math.floor(val).toLocaleString()}${unit}`;
    },
    getChipColor(dev: number): string {
      return getChipColor(dev);
    },
    getTopPercentColor(top: number): string {
      return getTopPercentColor(top);
    },
    getTopPercentHex(top: number, forLight = false): string {
      if (forLight) {
        if (top <= 1) return '#9333ea';
        if (top <= 5) return '#4f46e5';
        if (top <= 10) return '#0284c7';
        if (top <= 20) return '#0d9488';
        if (top <= 35) return '#16a34a';
        if (top <= 50) return '#65a30d';
        if (top <= 70) return '#d97706';
        return '#64748b';
      }
      if (top <= 1) return '#c084fc';
      if (top <= 5) return '#818cf8';
      if (top <= 10) return '#38bdf8';
      if (top <= 20) return '#2dd4bf';
      if (top <= 35) return '#4ade80';
      if (top <= 50) return '#a3e635';
      if (top <= 70) return '#fbbf24';
      return '#94a3b8';
    },
    getTitleAccentHex(color: string, forLight = false): string {
      if (forLight) {
        if (color.includes('deep-purple') || color.includes('purple')) return '#9333ea';
        if (color.includes('indigo')) return '#4f46e5';
        if (color.includes('pink')) return '#db2777';
        if (color.includes('red') || color.includes('deep-orange')) return '#e11d48';
        if (color.includes('amber') || color.includes('orange')) return '#d97706';
        if (color.includes('teal') || color.includes('cyan')) return '#0d9488';
        if (color.includes('green') || color.includes('lime')) return '#16a34a';
        if (color.includes('blue-grey') || color.includes('brown')) return '#475569';
        return '#0284c7';
      }
      if (color.includes('deep-purple') || color.includes('purple')) return '#c084fc';
      if (color.includes('indigo')) return '#818cf8';
      if (color.includes('pink')) return '#f472b6';
      if (color.includes('red') || color.includes('deep-orange')) return '#fb7185';
      if (color.includes('amber') || color.includes('orange')) return '#fbbf24';
      if (color.includes('teal') || color.includes('cyan')) return '#2dd4bf';
      if (color.includes('green') || color.includes('lime')) return '#4ade80';
      if (color.includes('blue-grey') || color.includes('brown')) return '#94a3b8';
      return '#38bdf8';
    },
    getTitleMedalStyle(color: string, forLight = false): Record<string, string> {
      const hex = this.getTitleAccentHex(color, forLight);
      if (forLight) {
        return {
          borderColor: `${hex}88`,
          background: `linear-gradient(135deg, ${hex}1f 0%, rgba(255, 255, 255, 0.92) 100%)`,
          color: this.activeTheme.textPrimary,
        };
      }
      return {
        borderColor: `${hex}88`,
        background: `linear-gradient(135deg, ${hex}30 0%, rgba(15, 23, 42, 0.85) 100%)`,
      };
    },
    getTitleText(badge: AdmiralTitleBadge): string {
      if (this.preview) return '------';
      if (!badge.param) {
        return `${this.$t(`Database.${badge.key}`)}`;
      }
      let displayName = badge.param;
      if (this.needTrans && badge.paramShipId) {
        const ship = this.shipMasterMap.get(badge.paramShipId);
        if (ship) displayName = this.getShipName(ship);
      }
      return `${this.$t(`Database.${badge.key}`, { name: displayName })}`;
    },
    getTitleReason(badge: AdmiralTitleBadge): string {
      const params: Record<string, string | number> = { ...(badge.reasonParams || {}) };
      if (this.needTrans && badge.paramShipId) {
        const ship = this.shipMasterMap.get(badge.paramShipId);
        if (ship) params.name = this.getShipName(ship);
      }
      if (badge.reasonNatKey) {
        params.nat = `${this.$t(`Database.${badge.reasonNatKey}`)}`;
      }
      if (badge.reasonTypeIdx !== undefined) {
        params.typeName = this.shipTypeLabels[badge.reasonTypeIdx] || '';
      }
      if (badge.reasonDetailKeys && badge.reasonDetailKeys.length) {
        const sep = this.isNotJapanese ? ', ' : '・';
        params.details = badge.reasonDetailKeys.map((k) => `${this.$t(`Database.${k}`)}`).join(sep);
      }
      return `${this.$t(`Database.${badge.reasonKey}`, params)}`;
    },
    isCardTitleSelected(id: string): boolean {
      return this.selectedCardTitleIds.includes(id);
    },
    toggleCardTitle(id: string) {
      const idx = this.selectedCardTitleIds.indexOf(id);
      if (idx >= 0) {
        this.hasCustomCardTitles = true;
        this.selectedCardTitleIds = this.selectedCardTitleIds.filter((v) => v !== id);
        return;
      }
      if (this.selectedCardTitleIds.length >= 4) return;
      this.hasCustomCardTitles = true;
      this.selectedCardTitleIds = [...this.selectedCardTitleIds, id];
    },
    getRankMedalColor(idx: number, forLight = false): string {
      if (idx >= 3) return this.activeTheme.textMuted;
      if (forLight) {
        if (idx === 0) return '#d97706';
        if (idx === 1) return '#64748b';
        return '#c2410c';
      }
      if (idx === 0) return '#fbbf24';
      if (idx === 1) return '#e2e8f0';
      return '#fb923c';
    },
    openFullList(kind: FullListKind) {
      this.fullListKind = kind;
      this.fullKeyword = '';
      this.fullPage = 1;
      this.fullListDialog = true;
    },
    formatPercentRate(rate: number | null): string {
      if (this.preview) return '';
      if (rate === null || !Number.isFinite(rate)) return '-';
      return `${rate.toFixed(1)}%`;
    },
    formatShipListSubText(level: number, count = 1): string {
      if (this.preview) return '';
      const lvText = `Lv.${level}`;
      if (count >= 2) {
        return `${lvText} / ${count}${this.$t('Database.隻')}`;
      }
      return lvText;
    },
    getRareItemRate(row: ItemComparisonRow): number | null {
      return this.itemUseTopCohort ? row.topCohortRate : row.serverRate;
    },
    getRareMaxStarRate(row: ItemComparisonRow): number | null {
      return this.itemUseTopCohort ? row.topCohortMaxStarRate : row.serverMaxStarRate;
    },
    getUnderRemodeledTargetText(row: ItemComparisonRow): string {
      const target = this.itemUseTopCohort ? row.topCohortAvgRemodel : row.serverAvgRemodel;
      return target !== null ? `★${row.ownedMaxStar} → ★${target.toFixed(1)}` : `★${row.ownedMaxStar} → -`;
    },
    translate(v: string): string {
      return v ? `${this.$t(v)}` : '';
    },
    getShipName(ship: ShipMaster, withFormSuffix = false): string {
      let name = ship.name || '';
      if (this.needTrans) {
        const array = ShipMaster.getSuffix(ship);
        name = `${array.map((v) => this.translate(v)).join('')}`;
      }
      return withFormSuffix ? appendDistinctFormSuffix(ship.id, name, !this.isNotJapanese) : name;
    },
    getItemName(item: ItemMaster): string {
      return this.needTrans ? `${this.$t(`${item.name}`)}` : item.name;
    },
    filterFlagshipItem(item: { searchText?: string; label?: string }, queryText: string): boolean {
      const q = (queryText || '').trim().toLowerCase();
      if (!q) return true;
      return (item.searchText || item.label || '').toLowerCase().includes(q);
    },
    statNum(value: number, digits?: number, suffix = ''): string {
      if (this.preview || !Number.isFinite(value)) return '';
      const text = digits === undefined ? `${value}` : value.toFixed(digits);
      return `${text}${suffix}`;
    },
    statInt(value: number): string {
      if (this.preview || !Number.isFinite(value)) return '';
      return Math.floor(value).toLocaleString();
    },
    formatFavoriteTags(row: FavoriteShipRow, includeLevel = true): string[] {
      if (this.preview) {
        const quiet: string[] = [];
        if (row.ribbonCount > 0) quiet.push(`${this.$t('Database.リボン短')}`);
        if (row.tasukiCount > 0) quiet.push(`${this.$t('Database.たすき短')}`);
        return quiet;
      }
      const tags: string[] = [];
      if (includeLevel) tags.push(`Lv${row.maxLevel}`);
      if (row.count >= 2) tags.push(`${row.count}${this.$t('Database.隻')}`);
      if (row.totalLuck >= 3) tags.push(`${this.$t('Common.運')}+${row.totalLuck}`);
      if (row.totalHp > 0) tags.push(`${this.$t('Common.耐久')}+${row.totalHp}`);
      if (row.totalAsw > 0) tags.push(`${this.$t('Common.対潜')}+${row.totalAsw}`);
      if (row.ribbonCount > 0) tags.push(`${this.$t('Database.リボン短')}`);
      if (row.tasukiCount > 0) tags.push(`${this.$t('Database.たすき短')}`);
      return tags;
    },
    formatFavoriteCardMeta(fav: FavoriteShipRow): string {
      const parts: string[] = [];
      if (fav.count >= 2) {
        parts.push(`${fav.count}${this.$t('Database.隻')}`);
        parts.push(`${this.$t('Database.総Lv')}.${fav.totalLevel.toLocaleString()}`);
      }
      if (fav.totalLuck >= 3) {
        parts.push(`${this.$t('Common.運')}+${fav.totalLuck}`);
      }
      if (fav.totalAsw > 0) {
        parts.push(`${this.$t('Common.対潜')}+${fav.totalAsw}`);
      }
      if (!parts.length && fav.totalHp > 0) {
        parts.push(`${this.$t('Common.耐久')}+${fav.totalHp}`);
      }
      return parts.join(' · ');
    },
    formatProudItemMeta(row: CardProudItemRow): string {
      const parts: string[] = [];
      if (row.remodel > 0) parts.push(`★${row.remodel}`);
      if (row.ownedCount >= 2) {
        const unit = `${this.$t('Database.所持個数単位')}`;
        parts.push(unit ? `${row.ownedCount}${unit}` : `x${row.ownedCount}`);
      }
      return parts.join(' ');
    },
    proudItemStarText(row: CardProudItemRow): string {
      return `★${row.remodel}`;
    },
    proudItemCountText(row: CardProudItemRow): string {
      return `x${row.ownedCount}`;
    },
    proudItemTotalText(row: CardProudItemRow): string {
      const prefix = `${this.$t('Database.自慢装備全所持接頭')}`;
      return `${prefix} x${row.ownedTotal}`;
    },
    proudItemOwnedCount(id: number, remodel: number): number {
      const stock = this.itemStock.find((st) => st.id === id);
      return stock ? (stock.num[remodel] || 0) : 0;
    },
    hasOwnedItemStock(): boolean {
      for (let i = 0; i < this.itemStock.length; i += 1) {
        const { num } = this.itemStock[i];
        for (let r = 0; r < num.length; r += 1) {
          if ((num[r] || 0) > 0) return true;
        }
      }
      return false;
    },
    pruneCardProudItems(picks: CardProudItemPick[]): CardProudItemPick[] {
      const hasStock = this.hasOwnedItemStock();
      const next: CardProudItemPick[] = [];
      for (let i = 0; i < picks.length && next.length < CARD_PROUD_ITEM_LIMIT; i += 1) {
        const pick = picks[i];
        const master = this.itemMasterMap.get(pick.id);
        if (!master || master.isEnemyItem) continue;
        if (hasStock && this.proudItemOwnedCount(pick.id, pick.remodel) <= 0) continue;
        if (next.some((v) => v.id === pick.id)) continue;
        next.push({ id: pick.id, remodel: pick.remodel });
      }
      return next;
    },
    persistCardProudItems(picks: CardProudItemPick[]) {
      const setting = this.$store.state.siteSetting as SiteSetting;
      setting.cardProudItems = picks.map((v) => ({ id: v.id, remodel: v.remodel }));
      this.$store.dispatch('updateSetting', setting);
    },
    restoreCardProudItems() {
      if (this.preview) return;
      const setting = this.$store.state.siteSetting as SiteSetting;
      const restored = restoreCardProudItems(setting.cardProudItems);
      if (!this.itemMasterMap.size) {
        this.cardProudItems = restored;
        return;
      }
      const pruned = this.pruneCardProudItems(restored);
      this.cardProudItems = pruned;
      const changed = pruned.length !== restored.length
        || pruned.some((v, i) => v.id !== restored[i].id || v.remodel !== restored[i].remodel);
      if (changed) this.persistCardProudItems(pruned);
    },
    openProudItemDialog() {
      this.restoreCardProudItems();
      this.proudItemDialog = true;
    },
    async openProudItemList(slotIndex: number) {
      this.proudPickSlot = slotIndex;
      this.proudItemListDialog = true;
      await this.$nextTick();
      const list = this.$refs.proudItemList as InstanceType<typeof ItemList> | undefined;
      if (!list) return;
      list.initialFilter(new Ship(), 0, [], 0, true);
      if (this.itemStock.length) {
        list.isStockOnly = true;
        list.filter();
      }
    },
    closeProudItemList() {
      this.proudItemListDialog = false;
    },
    changeProudItemDialogWidth(width: number) {
      this.proudItemDialogWidth = width;
    },
    onProudItemPicked(item: Item) {
      const { id, isEnemyItem } = item.data;
      const remodel = item.remodel || 0;
      if (!id || isEnemyItem) {
        this.closeProudItemList();
        return;
      }
      const next = this.cardProudItems.filter((v) => v.id !== id);
      const slot = Math.max(0, Math.min(this.proudPickSlot, CARD_PROUD_ITEM_LIMIT - 1));
      if (slot < next.length) next.splice(slot, 1, { id, remodel });
      else next.push({ id, remodel });
      this.cardProudItems = next.slice(0, CARD_PROUD_ITEM_LIMIT);
      this.persistCardProudItems(this.cardProudItems);
      this.closeProudItemList();
    },
    clearProudItem(slotIndex: number) {
      if (slotIndex < 0 || slotIndex >= this.cardProudItems.length) return;
      const next = this.cardProudItems.slice();
      next.splice(slotIndex, 1);
      this.cardProudItems = next;
      this.persistCardProudItems(next);
    },
    moveProudItem(slotIndex: number, delta: number) {
      const nextIndex = slotIndex + delta;
      if (slotIndex < 0 || nextIndex < 0 || nextIndex >= this.cardProudItems.length) return;
      const next = this.cardProudItems.slice();
      const [picked] = next.splice(slotIndex, 1);
      next.splice(nextIndex, 0, picked);
      this.cardProudItems = next;
      this.persistCardProudItems(next);
    },
    onProudItemSortEnd() {
      this.cardProudItems = this.cardProudItems.slice(0, CARD_PROUD_ITEM_LIMIT);
      this.persistCardProudItems(this.cardProudItems);
    },
    formatRareItemOwned(row: ItemComparisonRow): string {
      if (this.preview) return '';
      if (row.ownedCount <= 1) {
        return row.ownedMaxStar > 0 ? `★${row.ownedMaxStar}` : '';
      }
      const unit = `${this.$t('Database.所持個数単位')}`;
      const prefix = `${this.$t('Database.所持計接頭')}`;
      if (row.ownedMaxStar === 10 && row.ownedMaxStarCount === row.ownedCount) {
        return this.isNotJapanese && !unit ? `${row.ownedCount}× ★10` : `★10×${row.ownedCount}${unit}`;
      }
      if (row.ownedMaxStar === 10 && row.ownedMaxStarCount >= 2) {
        return `${prefix}${row.ownedCount}${unit}(★10×${row.ownedMaxStarCount})`;
      }
      if (row.ownedMaxStar > 0) {
        return `${prefix}${row.ownedCount}${unit}(${this.$t('Database.最大改修短')}${row.ownedMaxStar})`;
      }
      return prefix ? `${prefix}${row.ownedCount}${unit}` : `x${row.ownedCount}`;
    },
    onFlagshipImgError() {
      if (!this.flagshipImgFallback) {
        this.flagshipImgFallback = true;
      }
    },
    renderCardCanvas(): Promise<HTMLCanvasElement | null> {
      const div = document.getElementById('admiral-carte-capture') as HTMLDivElement | null;
      if (!div) return Promise.resolve(null);
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          html2canvas(div, {
            scale: 2,
            useCORS: true,
            backgroundColor: this.activeTheme.bgColor,
          })
            .then(resolve)
            .catch(reject);
        }, 80);
      });
    },
    async captureCarteCard() {
      if (!this.canExportCard) return;
      this.capturing = true;
      try {
        const canvas = await this.renderCardCanvas();
        if (!canvas) return;
        const link = document.createElement('a');
        const setting = this.$store.state.siteSetting as SiteSetting;
        const ext = setting.imageType === 'jpg' ? 'jpg' : 'png';
        link.href = canvas.toDataURL(ext === 'png' ? 'image/png' : 'image/jpeg');
        link.download = `fleet_statics_${Convert.formatDate(new Date(), 'yyyyMMdd-HHmmss')}.${ext}`;
        link.click();
      } finally {
        this.capturing = false;
      }
    },
    async copyCarteCard() {
      if (!this.canExportCard || !this.canCopyImage) return;
      this.copying = true;
      this.copyStatusText = '';
      this.copyStatusError = false;
      try {
        const canvas = await this.renderCardCanvas();
        if (!canvas) return;
        const blob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob(resolve, 'image/png');
        });
        if (!blob) throw new Error('blob_failed');
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        this.copyStatusText = `${this.$t('Database.画像をコピーしました')}`;
      } catch {
        this.copyStatusError = true;
        this.copyStatusText = `${this.$t('Database.画像コピー失敗')}`;
      } finally {
        this.copying = false;
      }
    },
    revokeExpandedCardUrl() {
      if (this.expandedCardUrl && this.expandedCardUrl.startsWith('blob:')) {
        URL.revokeObjectURL(this.expandedCardUrl);
      }
      this.expandedCardUrl = '';
    },
    async openExpandedCard() {
      if (!this.canExportCard) return;
      this.expanding = true;
      try {
        const canvas = await this.renderCardCanvas();
        if (!canvas) return;
        const blob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob(resolve, 'image/png');
        });
        const nextUrl = blob ? URL.createObjectURL(blob) : canvas.toDataURL('image/png');
        this.revokeExpandedCardUrl();
        this.expandedCardUrl = nextUrl;
        this.expandedCardDialog = true;
      } finally {
        this.expanding = false;
      }
    },
  },
});
</script>
