import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import DetailBackLink from '../../src/components/DetailBackLink';
import EmptyStateActions from '../../src/components/EmptyStateActions';
import EnhancedHostPlantDisplay from '../../src/components/EnhancedHostPlantDisplay';
import NativeShareButton from '../../src/components/NativeShareButton';
import PlantInsectFilterBar from '../../src/components/PlantInsectFilterBar';

const render = (location, element) => renderToStaticMarkup(<StaticRouter location={location}>{element}</StaticRouter>);

export const renderBackLink = (location, props) => render(location, <DetailBackLink {...props} />);
export const renderHostPlants = (props) => render('/moth/test/', <EnhancedHostPlantDisplay {...props} />);
export const renderFilterBar = (props) => render('/plant/test/', <PlantInsectFilterBar onChange={() => {}} {...props} />);
// 昆虫詳細と同じように、欄の見出しと一覧の本体を分けて置く
export const renderHostPlantCard = (props) => render('/moth/test/', (
  <EnhancedHostPlantDisplay {...props}>
    {({ body, headingId, hasFlowerVisits, countLabel }) => (
      <>
        <h2><span id={headingId}>{hasFlowerVisits ? 'HOST / FLOWER' : 'HOST'}</span></h2>
        <b>{countLabel}</b>
        {body}
      </>
    )}
  </EnhancedHostPlantDisplay>
));
export const renderEmptyStateActions = (props) => render('/', <EmptyStateActions {...props} />);
export const renderShare = (props) => render('/moth/test/', <NativeShareButton {...props}><a href="https://example.com/">LINE</a></NativeShareButton>);
