import { getHostResourceType } from './hostResource.js';
import { getPublicHostPlantNote } from './publicHostPlantNotes.js';
import { isFlowerVisitRecord } from './flowerVisitPlants.js';
import { resolveHostPlantHomonym } from './plantNameUtils.js';
import { getSourceNonfeedingEvidence } from './sourceNonfeedingEvidence.js';

// Missing source values are evidence gaps, not defaults to be filled by the UI.
// Both the runtime dataset and static pages use this conversion.
export const normalizeHostRecord = (row = {}, rawOwner) => {
  const family = (row.plant_family || '').trim();
  const name = resolveHostPlantHomonym((row.plant_name || '').trim(), family);
  const sourceEvidence = getSourceNonfeedingEvidence(row, rawOwner);
  const record = {
    recordId: (row.record_id || '').trim(),
    name,
    family,
    observationType: (row.observation_type || '').trim(),
    plantPart: (row.plant_part || '').trim(),
    lifeStage: (row.life_stage || '').trim(),
    reference: (row.reference || '').trim(),
    notes: getPublicHostPlantNote(row.notes || '', name),
    resourceType: sourceEvidence.namedSubstrateEvidence === true
      ? 'substrate' : getHostResourceType(name, row.plant_part),
    isDetailed: true,
    ...sourceEvidence,
  };
  return { ...record, isFlowerVisit: isFlowerVisitRecord(record) };
};
