import { describeHeadConformance } from '../../../test-kit/headConformance.js';
import { makeDomDriver } from '../../../test-kit/domDriver.js';
import { describeSharedBehavior } from '../../../test-kit/sharedBehavior.js';
import { html3dHead } from './head.js';

describeSharedBehavior(html3dHead, makeDomDriver('html'));

describeHeadConformance('3D head', html3dHead);
