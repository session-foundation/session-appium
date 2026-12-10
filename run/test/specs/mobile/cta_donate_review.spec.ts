import test, { TestInfo } from '@playwright/test';

import { TestSteps } from '../../../types/allure';
import { bothPlatformsIt } from '../../../types/sessionIt';
import { USERNAME } from '../../../types/testing';
import { CloseSettings } from '../../locators';
import { CTAHeading } from '../../locators/global';
import { PlusButton, ReviewPromptItsGreatButton } from '../../locators/home';
import { PathMenuItem, UserSettings } from '../../locators/settings';
import { newUser } from '../../utils/create_account';
import {
  closeApp,
  openAppOnPlatformSingleDevice,
  SupportedPlatformsType,
} from '../../utils/open_app';
import { FRESH_INSTALL_CONTEXT } from '../../utils/pro_context';
import { returnHomeFromPath } from '../../utils/review_prompt';
import { forceStopAndRestart } from '../../utils/utilities';

bothPlatformsIt({
  title: 'Donate CTA does not show after positive review',
  risk: 'high',
  testCb: donateCTAReview,
  countOfDevicesNeeded: 1,
  allureSuites: {
    parent: 'Donations',
  },
  allureDescription:
    'Verifies that the Donate CTA is not shown automatically after dismissing the positive review prompt and restarting the app. The automatic donation CTA is switched off; it is only reachable on request.',
});

async function donateCTAReview(platform: SupportedPlatformsType, testInfo: TestInfo) {
  const { device } = await test.step(TestSteps.SETUP.NEW_USER, async () => {
    const { device } = await openAppOnPlatformSingleDevice(
      platform,
      testInfo,
      FRESH_INSTALL_CONTEXT
    );
    await newUser(device, USERNAME.ALICE, { saveUserData: false });
    return { device };
  });
  await test.step(TestSteps.OPEN.PATH, async () => {
    await device.clickOnElementAll(new UserSettings(device));
    await device.clickOnElementAll(new PathMenuItem(device));
    await returnHomeFromPath(device);
  });
  // The review prompt appearing is what makes the absence below meaningful: it shows the trigger that
  // used to raise the Donate CTA did happen.
  await test.step('Dismiss review prompt and restart the app', async () => {
    await device.clickOnElementAll(new ReviewPromptItsGreatButton(device));
    await device.clickOnElementAll(new CloseSettings(device));
    await forceStopAndRestart(device);
  });
  await test.step('Verify Donate CTA does not show', async () => {
    await device.waitForTextElementToBePresent(new PlusButton(device));
    await device.verifyElementNotPresent({ ...new CTAHeading(device).build(), maxWait: 5_000 });
  });
  await test.step(TestSteps.SETUP.CLOSE_APP, async () => {
    await closeApp(device);
  });
}
