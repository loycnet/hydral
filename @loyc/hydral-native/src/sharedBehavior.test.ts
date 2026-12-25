import { makeDomDriver } from '../../../test-kit/domDriver.js';
import { describeSharedBehavior } from '../../../test-kit/sharedBehavior.js';
import { nativeHead } from './head.js';

describeSharedBehavior(nativeHead, makeDomDriver('native'));
