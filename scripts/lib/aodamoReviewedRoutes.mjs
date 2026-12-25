// The source-literal names アオダモ and コバノトネリコ denote the same form
// in Flora II p359. Never infer a biological relation from a historical URL.
export function hasReviewedAodamoIdentity(details) {
  const ao=details?.アオダモ, ke=details?.ケアオダモ, maru=details?.マルバアオダモ;
  const exact=(d,sc)=>d?.scientificName===sc && d.familyName==='モクセイ科';
  const flora=d=>d?.profile?.source==='日本の野生植物 第2巻'
    && d.profile?.printedPage==='359' && d.profile?.page==='180';
  return exact(ao,'Fraxinus lanuginosa f. serrata')
    && !details?.コバノトネリコ && ao.aliases?.includes('コバノトネリコ')
    && exact(ke,'Fraxinus lanuginosa f. lanuginosa') && flora(ke)
    && ke.ambiguousAliases?.includes('アオダモ') && !ke.aliases?.includes('アオダモ')
    && exact(maru,'Fraxinus sieboldiana') && flora(maru);
}
export function reviewedAodamoJaNames(details,name) {
  return hasReviewedAodamoIdentity(details) && ['アオダモ','コバノトネリコ'].includes(name)
    ? ['アオダモ','コバノトネリコ'] : [];
}
