import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import Papa from 'papaparse';
import { readButterflyLarvaeAudit } from './shirozuHara.mjs';

const read = file => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
const audit = JSON.parse(read('data/source_audits/plant-profile-coverage-2026-12-27.json'));
const accountFile = 'normalized_data/plant_diagnostic_accounts.csv';
const larvaePlants = readButterflyLarvaeAudit().plant_accounts;

function webSource(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new Error('植物の識別文の参照先が不正です');
  }
  return url;
}

function checkIdentity(change) {
  if (!change.before || !change.after || change.before === change.after ||
      new Set(change.references.map(value => webSource(value).hostname)).size < 2 ||
      !audit.reviews.some(r => r.name === change.name && r.scientific_name === change.after)) {
    throw new Error(`学名訂正の根拠が不足しています ${change.name}`);
  }
}

// 和名の対応を別資料で確かめたものだけを、学名の逆引き索引を作る前に訂正する。
// YList の原スナップショットや昆虫側で記録された植物名は変更しない。
export function reviewedPlantIdentities(input, profiles = []) {
  const plants = { ...input.plants };
  const aliasToCanonical = { ...input.aliasToCanonical };
  const familiesMap = { ...input.familiesMap };
  const ordersMap = { ...input.ordersMap };
  // 出典の文字列まで別名に入った3件だけを、表示と逆引きで同時に直す。
  // 同名異種を区別するために付記された著者名・年まで一律に削らない。
  for (const { name, before, after, references } of audit.alias_corrections) {
    const plant = plants[name];
    const matches = plant?.aliases?.filter(alias => alias === before || alias === after);
    if (matches?.length !== 1 || !before.startsWith(after + ' (') || plants[after] ||
        aliasToCanonical[matches[0]] !== name ||
        (aliasToCanonical[after] && aliasToCanonical[after] !== name) ||
        new Set(references.map(value => webSource(value).hostname)).size < 2) {
      throw new Error(`別名の出典または対応先が異なります ${name}`);
    }
    plants[name] = { ...plant, aliases: plant.aliases.map(alias => alias === before ? after : alias) };
    delete aliasToCanonical[before];
    aliasToCanonical[after] = name;
  }
  // 登録順によって別の種に結び付く名前は、原典と照合した上で両方の索引を訂正する。
  for (const row of audit.alias_decisions) {
    const { name, action, owners, from_name: previous, target } = row;
    const accepted = action === 'alias' ? target : '';
    const mapping = input.aliasToCanonical?.[name] || '';
    const identity = input.plants[name]?.scientificName || '';
    if (!['alias', 'separate', 'record', 'canonical'].includes(action) || !owners[previous] ||
        ![previous, accepted].includes(mapping) || ![row.before, row.after || ''].includes(identity) ||
        !row.reason || new Set(row.references.map(value => webSource(value).hostname)).size < 2) {
      throw new Error(`別名の照合対象が変わりました ${name}`);
    }
    for (const [key, scientificName] of Object.entries(owners)) {
      const plant = plants[key];
      const corrected = audit.alias_decisions.find(other => other.name === key)?.after;
      if (![scientificName, corrected].filter(Boolean).includes(input.plants[key]?.scientificName) ||
          !(plant?.aliases?.includes(name) || plant?.ambiguousAliases?.includes(name))) {
        throw new Error(`別名と登録先が一致しません ${name} / ${key}`);
      }
      if (key === accepted || key === name) continue;
      plants[key] = {
        ...plant,
        aliases: plant.aliases.filter(alias => alias !== name),
        ambiguousAliases: [...new Set([...(plant.ambiguousAliases || []), name])],
      };
    }
    if (accepted) {
      // 別名の適用先が図鑑にのみある場合も、見出し・科・学名を確認する。
      if (row.target_profile_id) {
        const profile = profiles.find(p => p.profile_id === row.target_profile_id);
        const { familyJp, familyEn, orderJp, orderEn } = plants[previous];
        if (!profile || profile.plant_name !== accepted || profile.family !== familyJp ||
            profile.scientific_name !== row.target_scientific ||
            (plants[accepted] && plants[accepted].scientificName !== row.target_scientific)) {
          throw new Error(`別名の参照先と図鑑が一致しません ${name}`);
        }
        plants[accepted] ??= { familyJp, familyEn, orderJp, orderEn, aliases: [], scientificName: row.target_scientific };
        familiesMap[familyJp] = [...new Set([...(familiesMap[familyJp] || []), accepted])];
        ordersMap[orderJp] = [...new Set([...(ordersMap[orderJp] || []), accepted])];
      }
      const detail = plants[accepted];
      if (!detail?.scientificName) throw new Error(`別名の参照先がありません ${name}`);
      plants[accepted] = { ...detail, aliases: [...new Set([...detail.aliases, name])] };
      aliasToCanonical[name] = accepted;
      continue;
    }
    delete aliasToCanonical[name];
    if (action === 'record') {
      // 種に絞れなかった原文には候補種の学名を割り当てない。
      if (plants[name]) plants[name] = { ...plants[name], aliases: [], scientificName: '' };
      continue;
    }
    if (!row.after) throw new Error(`学名がありません ${name}`);
    if (!plants[name]) {
      const { familyJp, familyEn, orderJp, orderEn } = plants[previous];
      plants[name] = { familyJp, familyEn, orderJp, orderEn, aliases: [] };
      familiesMap[familyJp] = [...new Set([...(familiesMap[familyJp] || []), name])];
      ordersMap[orderJp] = [...new Set([...(ordersMap[orderJp] || []), name])];
    }
    plants[name] = { ...plants[name], scientificName: row.after };
  }
  for (const row of audit.scientific_corrections) {
    checkIdentity(row);
    const plant = plants[row.name];
    if (plant?.familyJp !== row.family || ![row.before, row.after].includes(plant.scientificName)) {
      throw new Error(`和名と学名の訂正対象が変わりました ${row.name}`);
    }
    plants[row.name] = { ...plant, scientificName: row.after };
  }
  return { plants, aliasToCanonical, familiesMap, ordersMap };
}

// 名寄せを解除した既存の種のうち、識別点を確認したものは比較先として残す。
// 原名の記録を比較先へ転記しない。
export function retainedPlantAccounts() {
  const taxa = new Map(audit.alias_decisions.flatMap(row => Object.entries(row.owners)));
  // 白水（2006）p.280 はホウライイケマをホウライカガミの誤記と訂正。
  // 植物の識別文と既存 URL は残し、誤記に基づく食草の対応だけを外す。
  taxa.set('ホウライイケマ', 'Cynanchum formosanum');
  // 2006年版との追加照合で、最後の食草記録を取り下げた既存の識別文。
  // 照合台帳の学名と植物名簿の学名が一致したときだけページを残す。
  for (const [name, scientific] of [
    ['アブラシバ', 'Carex satsumensis'], ['エゾヘビイチゴ', 'Fragaria vesca'],
    ['オオバキスミレ', 'Viola brevistipulata subsp. brevistipulata var. brevistipulata'],
    ['シバスゲ', 'Carex nervata'], ['ツルヨシ', 'Phragmites japonicus'],
    ['テリハキンバイ', 'Potentilla riparia'], ['ナガハシスミレ', 'Viola rostrata subsp. japonica'],
    ['ヒゴスミレ', 'Viola chaerophylloides var. sieboldiana'],
  ]) taxa.set(name, scientific);
  return audit.reviews.filter(r => r.site_scientific_name && taxa.get(r.name) === r.site_scientific_name)
    .map(r => [r.name, r.site_scientific_name]);
}

// 初出時の転記と履歴の検証に使うCSVを保持し、原本と照合した同一の見出しだけを補正する。
export function reviewedPlantProfiles(input) {
  const changes = new Map(audit.profile_corrections.map(row => [row.profile_id, row]));
  if (changes.size !== audit.profile_corrections.length) throw new Error('植物の学名訂正に重複があります');
  const profiles = input.map(profile => {
    const change = changes.get(profile.profile_id);
    if (!change) return profile;
    checkIdentity(change);
    if (profile.plant_name !== change.name || profile.family !== change.family ||
        profile.source !== change.source || profile.printed_page !== change.printed_page ||
        profile.scientific_name !== change.before || profile.identification) {
      throw new Error(`図鑑の学名訂正対象が変わりました ${change.name}`);
    }
    changes.delete(profile.profile_id);
    return { ...profile, scientific_name: change.after };
  });
  if (changes.size) throw new Error('植物の学名訂正対象が見つかりません');
  // 同じ段落内で変種名が変わる場合、変種ごとの分布・生育地を分ける。
  // 基準変種の花期、草丈、比較文などを後の変種に引き継がない。
  const byId = new Map(profiles.map(row => [row.profile_id, row]));
  const names = new Set(profiles.map(row => row.plant_name));
  if (byId.size !== profiles.length) throw new Error('植物のプロフィールIDに重複があります');
  // 広義の種と亜種、変種、栽培品種を区別する。比較文や識別文は上書きしない。
  const scopeFields = new Set([
    'distribution', 'habitat', 'height', 'flower_period', 'printed_page', 'page',
    'family', 'family_latin', 'genus_jp', 'genus_scientific', 'scientific_name',
  ]);
  for (const row of audit.scope_corrections) {
    const profile = byId.get(row.profile_id);
    const keys = Object.keys(row.after);
    if (!profile || profile.plant_name !== row.name || profile.identification ||
        profile.scientific_name !== row.original_scientific || profile.source !== row.source ||
        profile.printed_page !== row.printed_page || !row.reason ||
        !keys.length || keys.length !== Object.keys(row.before).length ||
        keys.some(key => !scopeFields.has(key) || !Object.hasOwn(row.before, key) ||
          profile[key] !== row.before[key] || row.after[key] === row.before[key] ||
          typeof row.after[key] !== 'string' || /[<>\uFFFD]/.test(row.after[key])) ||
        new Set(row.references.map(value => webSource(value).hostname)).size < 2) {
      throw new Error(`原典の分類と記述を確認してください ${row.name}`);
    }
    byId.set(row.profile_id, { ...profile, ...row.after });
  }
  for (const split of audit.variety_profiles) {
    const parent = byId.get(split.parent_id);
    const matches = (name, scientific) =>
      audit.reviews.some(r => r.name === name && r.scientific_name === scientific &&
        r.heading === name && r.book === split.source && r.book_pages === split.printed_page);
    if (!parent || parent.plant_name !== split.parent_name || parent.identification ||
        parent.scientific_name !== split.parent_science_before || parent.family !== split.family ||
        parent.source !== split.source || parent.page !== split.pdf_page ||
        parent.printed_page !== split.printed_page || names.has(split.name) ||
        !matches(split.name, split.scientific) || !matches(split.parent_name, split.parent_science) ||
        split.scientific === split.parent_science || !split.distribution || !split.reason ||
        new Set(split.references.map(value => webSource(value).hostname)).size < 2) {
      throw new Error(`変種の記載と原典が一致しません ${split.name}`);
    }
    names.add(split.name);
    byId.set(split.parent_id, { ...parent, scientific_name: split.parent_science });
    profiles.push({
      profile_id: split.parent_id + '-' + split.name,
      plant_name: split.name,
      scientific_name: split.scientific,
      family: split.family,
      family_latin: parent.family_latin,
      genus_jp: parent.genus_jp,
      genus_scientific: parent.genus_scientific,
      source: split.source,
      printed_page: split.printed_page,
      page: split.pdf_page,
      distribution: split.distribution,
      habitat: split.habitat,
      extraction_method: '原典の変種別解説を照合',
    });
  }
  return profiles.map(row => byId.get(row.profile_id) ?? row);
}

function readAccounts() {
  if (audit.file !== accountFile) throw new Error('植物の識別文のファイル名が一致しません');
  const csv = read(accountFile);
  if (createHash('sha256').update(csv).digest('hex') !== audit.sha256) {
    throw new Error('植物の識別文と照合台帳が一致しません');
  }
  const { data, errors } = Papa.parse(csv, { header: true, skipEmptyLines: true });
  if (errors.length) throw new Error(errors[0].message);
  return data.concat(larvaePlants.map(entry => entry.account));
}

function checkReference(row, review) {
  const url = webSource(row.url);
  const check = webSource(review.check_url);
  const page = row.pdf_page;
  if (!row.source || !review.check_source || !review.note || url.href === check.href ||
      (page && (!/^[1-9]\d*$/.test(page) || url.hash !== `#page=${page}`)) ||
      (url.pathname.toLowerCase().endsWith('.pdf') && !page)) {
    throw new Error(`植物の識別文の出典が不正です ${row.plant_name}`);
  }
}

// 同じ和名の先頭一致や別名経由で形質を他種に渡さない。記載のなかった植物も
// 食草・訪花・採集・植物相の各資料が統合された後の、確認済みの1見出しにだけ付ける。
export function attachPlantDiagnosticAccounts(details, accounts = readAccounts()) {
  const reviewed = audit.reviews.concat(larvaePlants.map(entry => entry.review));
  const reviews = new Map(reviewed.map(review => [review.name, review]));
  if (reviews.size !== reviewed.length) throw new Error('植物の識別文の台帳に重複があります');
  for (const row of accounts) {
    const name = row.plant_name;
    const detail = details[name];
    const review = reviews.get(name);
    let profile = detail?.profile;
    if (!review || detail?.name !== name || profile?.identification ||
        detail.family !== row.family || (detail.scientificName || '') !== review.site_scientific_name ||
        (detail.scientificName && row.scientific_name !== detail.scientificName) ||
        row.scientific_name !== review.scientific_name || !row.scientific_name ||
        (profile?.source || '') !== review.book || (profile?.printedPage || '') !== review.book_pages ||
        (profile?.sourcePlantName || name) !== review.heading ||
        !row.text.endsWith('。') || /[<>\uFFFD]/.test(row.text)) {
      throw new Error(`識別文の対象・学名・原典が一致しません ${name}`);
    }
    const key = { name, kind: review.kind, text: row.text };
    // 書籍・別資料で確認した形質の対象。未同定の寄主名を分類索引に登録しない。
    if (!detail.scientificName) key.referenceTaxon = row.scientific_name;
    if (review.kind === 'species_key' || review.kind === 'species_account') {
      webSource(review.check_url);
      // 検索表だけに載る種には、同じページの別種の解説・分布を付けない。
      if (review.key_genus) {
        if (profile?.genusJp || review.kind !== 'species_key' || !review.key_genus.endsWith('属') ||
            (profile && (profile.source !== row.source || profile.printedPage !== row.printed_page)) ||
            !/^日本の野生植物 第[12]巻$/.test(row.source)) {
          throw new Error(`検索表だけにある種の出典を確認してください ${name}`);
        }
        profile = { ...profile, source: row.source, genusJp: review.key_genus };
      }
      if (profile?.source !== row.source || (review.kind === 'species_key' && !profile.genusJp) ||
          !/^[1-9]\d*$/.test(row.printed_page) || !/^[1-9]\d*$/.test(row.pdf_page) ||
          (review.kind === 'species_account' && row.printed_page !== profile.printedPage) ||
          Math.floor(Number(row.printed_page) / 2) + 1 !== Number(row.pdf_page) ||
          !review.check_url || !review.check_source || !review.note) {
        throw new Error(`種の検索表・解説の巻と頁を確認してください ${name}`);
      }
      key.printedPage = row.printed_page;
      // 比較文に別種の解説を使うときは、その種の頁を独立して表示する。
      if (review.compare_account) {
        const { name: other, printed_page: page } = review.compare_account;
        const otherProfile = details[other]?.profile;
        if (name === other || !row.text.includes(other) || otherProfile?.source !== row.source ||
            !/^[1-9]\d*$/.test(page) || otherProfile.printedPage !== page ||
            (otherProfile.sourcePlantName || other) !== other) {
          throw new Error(`比較対象の種の出典が異なります ${name} / ${other}`);
        }
        key.comparison = { name: other, printedPage: page };
      }
    } else if (review.kind === 'species_reference') {
      checkReference(row, review);
      key.reference = { source: row.source, url: row.url, printedPage: row.printed_page };
    } else {
      throw new Error(`種ごとの根拠がありません ${name}`);
    }
    if (review.replaces_comparison) {
      if (profile?.distinguishingFeatures !== review.replaces_comparison) {
        throw new Error(`置き換え対象の比較文が変わりました ${name}`);
      }
      key.replacesComparison = true;
    }
    if (review.historical_range) {
      if (profile?.distribution !== review.historical_range || !key.reference) {
        throw new Error(`分類変更前の分布の出典を確認してください ${name}`);
      }
      key.historicalRange = true;
    }
    detail.profile = { ...profile, identification: key };
    reviews.delete(name);
  }
  if (reviews.size) throw new Error(`植物の識別文に不足があります ${[...reviews.keys()].slice(0, 3)}`);
  for (const { name, text, sources, compare, scope, reference_taxon: referenceTaxon } of audit.name_notes) {
    const entry = details[name];
    const taxon = entry?.scientificName || entry?.profile?.identification?.referenceTaxon;
    const invalidTaxon = scope === 'historical'
      ? !referenceTaxon || taxon !== referenceTaxon
      : !!entry?.scientificName;
    if (!entry || entry.name !== name || invalidTaxon || entry.nameNote ||
        !['record', 'spelling', 'historical'].includes(scope) || !!entry.profile !== (scope !== 'record') ||
        !text.endsWith('。') || /[<>\uFFFD]/.test(text) ||
        new Set(compare).size !== compare.length ||
        compare.some(target => target === name || !details[target]?.profile) ||
        sources.length < 2 || new Set(sources.map(r => r.source)).size !== sources.length) {
      throw new Error(`記録名の注記と比較先を確認してください ${name}`);
    }
    for (const ref of sources) {
      if (!ref.source) throw new Error(`記録名の出典がありません ${name}`);
      if (ref.url) webSource(ref.url);
    }
    // 比較先のプロフィールや昆虫を取り込まない。
    entry.nameNote = { text, sources, compare };
  }
  for (const { name, action, compare, after, record_name: recordName } of audit.alias_decisions) {
    if (recordName && (action !== 'record' || details[name])) throw new Error(`旧記録名が残っています ${name}`);
    const entry = details[recordName || name];
    if (action === 'record') {
      if (!entry?.nameNote || entry.scientificName || entry.profile || !compare?.length ||
          compare.join('|') !== entry.nameNote.compare.join('|')) {
        throw new Error(`原文の記録名と比較先を確認してください ${name}`);
      }
    } else if (action === 'canonical' && (entry?.scientificName !== after || !entry.profile?.distinguishingFeatures)) {
      throw new Error(`別名の統合先と原典の不一致 ${name}`);
    } else if (action === 'separate' && (entry?.scientificName !== after || !entry.profile?.identification)) {
      throw new Error(`別名から分けた植物の識別文がありません ${name}`);
    }
  }
}
