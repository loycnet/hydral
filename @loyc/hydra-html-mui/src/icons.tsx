import { createSvgIcon } from '@mui/material/utils';

// Material Design icons that the widgets use, drawn here so that the head does not depend on
// @mui/icons-material.

export const ArrowDropDownIcon = createSvgIcon(<path d="M7 10l5 5 5-5z"/>, 'ArrowDropDown');
export const CheckIcon = createSvgIcon(<path d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>, 'Check');
export const ChevronRightIcon = createSvgIcon(<path d="M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/>,
                                              'ChevronRight');
export const CloseIcon = createSvgIcon(
    <path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>,
    'Close');
export const ExpandMoreIcon = createSvgIcon(<path d="M16.59 8.59 12 13.17 7.41 8.59 6 10l6 6 6-6z"/>, 'ExpandMore');
