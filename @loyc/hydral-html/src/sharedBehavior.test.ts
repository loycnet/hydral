import { makeDomDriver } from '../../../test-kit/domDriver.js';
import { describeSharedBehavior } from '../../../test-kit/sharedBehavior.js';
import { htmlHead } from './head.js';

describeSharedBehavior(htmlHead, makeDomDriver('html'));
