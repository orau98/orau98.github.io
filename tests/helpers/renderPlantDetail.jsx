import { renderToStaticMarkup } from 'react-dom/server';
import { Route, Routes, StaticRouter } from 'react-router-dom';
import HostPlantDetail from '../../src/HostPlantDetail';

export const renderPlantDetail = (pathname, props) => renderToStaticMarkup(
  <StaticRouter location={pathname}>
    <Routes>
      <Route path={props.locale === 'en' ? '/en/plant/:plantName' : '/plant/:plantName'} element={<HostPlantDetail {...props} />} />
    </Routes>
  </StaticRouter>,
);
