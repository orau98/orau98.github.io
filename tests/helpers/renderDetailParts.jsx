import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import DetailBackLink from '../../src/components/DetailBackLink';
import EnhancedHostPlantDisplay from '../../src/components/EnhancedHostPlantDisplay';
import PlantInsectFilterBar from '../../src/components/PlantInsectFilterBar';

const render = (location, element) => renderToStaticMarkup(<StaticRouter location={location}>{element}</StaticRouter>);

export const renderBackLink = (location, props) => render(location, <DetailBackLink {...props} />);
export const renderHostPlants = (props) => render('/moth/test/', <EnhancedHostPlantDisplay {...props} />);
export const renderFilterBar = (props) => render('/plant/test/', <PlantInsectFilterBar onChange={() => {}} {...props} />);
