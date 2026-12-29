import {soundAssets as assets, soundMap as cues} from '../../arsenal/base/sound.mjs';
import opening, {duration} from './opening.mjs';

export {soundCodec} from '../../arsenal/base/sound.mjs';
export const soundAssets = [...assets, opening];
export const soundMap = {...cues, 'access/open': [[assets.length, 0, duration]]};
