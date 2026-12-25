import { makeDomDriver } from '../../../test-kit/domDriver.js';
import { describeSharedBehavior } from '../../../test-kit/sharedBehavior.js';
import { htmlMuiHead } from './head.js';
import { config } from 'react-transition-group';

// Match head.test.tsx so transitions do not outlive the test.
config.disabled = true;

describeSharedBehavior(htmlMuiHead, makeDomDriver('html'));
