import React from 'react';
import { Composition } from 'remotion';
import { HowTo, HOWTO_FRAMES, HOWTO_AR_FRAMES } from './HowTo'; import { Ad, AD_FRAMES } from './Ad';
export const Root: React.FC = () => <>
  <Composition id="HowTo" component={HowTo} durationInFrames={HOWTO_FRAMES} fps={30} width={1920} height={1080} />
  <Composition id="Ad" component={Ad} durationInFrames={AD_FRAMES} fps={30} width={1080} height={1920} />
  <Composition id="HowToArabic" component={HowTo} defaultProps={{ ar: true }} durationInFrames={HOWTO_AR_FRAMES} fps={30} width={1920} height={1080} />
  <Composition id="AdArabic" component={Ad} defaultProps={{ ar: true }} durationInFrames={AD_FRAMES} fps={30} width={1080} height={1920} /></>;
