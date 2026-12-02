import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter, Route, Routes } from 'react-router-dom';
import Header from '../src/components/Header';
import HostPlantDetail from '../src/HostPlantDetail';
import MothDetail from '../src/MothDetail';
import { getInsectSectionConfig, PLANT_SECTION_CONFIG } from '../src/utils/siteTaxonomy';

const insectIndexes = new WeakMap();

function prepareInsectImageIndex(raw) {
  if (!insectIndexes.has(raw)) {
    insectIndexes.set(raw, { names: new Set(raw.names), exts: raw.exts });
  }
  return insectIndexes.get(raw);
}

// The live App owns the header once it mounts. Its loading fallback keeps only body.
export function renderProfileFirstPaint(pathname, data) {
  const { kind, type, props, locale, imageIndex, plantImageFilenames } = data;
  const isPlant = kind === 'plant';
  const section = isPlant ? PLANT_SECTION_CONFIG : getInsectSectionConfig(type);
  const route = (locale === 'en' ? '/en/' : '/') + section.routeSegment + '/:' + section.detailParam;
  const Detail = isPlant ? HostPlantDetail : MothDetail;
  const firstPaint = isPlant ? { plantImageFilenames } : { insectImageIndex: prepareInsectImageIndex(imageIndex) };

  const render = (element) => renderToStaticMarkup(<StaticRouter location={pathname}>{element}</StaticRouter>);
  return {
    header: render(<Header {...props} locale={locale} theme="light" setTheme={() => {}} />),
    body: render(
      <Routes>
        <Route path={route} element={<Detail {...props} locale={locale} theme="light" firstPaint={firstPaint} />} />
      </Routes>,
    ),
  };
}
