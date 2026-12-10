import test, { TestInfo } from '@playwright/test';

import { setIOSFirstInstallDate } from '../../../shared/mock_time';
import { TestSteps } from '../../../types/allure';
import { iosIt } from '../../../types/sessionIt';
import { USERNAME } from '../../../types/testing';
import { CTAHeading } from '../../locators/global';
import { PlusButton } from '../../locators/home';
import { newUser } from '../../utils/create_account';
import {
  closeApp,
  openAppOnPlatformSingleDevice,
  SupportedPlatformsType,
} from '../../utils/open_app';
import { MobileTestContext } from '../../utils/pro_context';

// iOS uses app-level time override (customFirstInstallDateTime capability).
// Android would require system-level time manipulation (`adb root` + `toybox date`), which
// doesn't work on Play Store images (needed for future billing tests).
// Time manipulation through Android system UI is too brittle so these tests are iOS-only.

iosIt({
  title: 'Donate CTA does not show if app installed >=7 days ago',
  risk: 'high',
  testCb: donateCTADoesntShowSevenDaysAgo,
  countOfDevicesNeeded: 1,
  allureSuites: {
    parent: 'Donations',
  },
  allureDescription:
    'Mocks a custom install date 7 days 2 minutes ago, opens the app, and verifies that the Donate CTA is not shown. The automatic donation CTA is switched off, so an install old enough to have triggered it no longer does.',
});

async function donateCTADoesntShowSevenDaysAgo(
  platform: SupportedPlatformsType,
  testInfo: TestInfo
) {
  const iosContext: MobileTestContext = {
    iosCustomInstallTime: setIOSFirstInstallDate({ days: -7, minutes: -2 }),
  };
  const { device } = await test.step(TestSteps.SETUP.NEW_USER, async () => {
    const { device } = await openAppOnPlatformSingleDevice(platform, testInfo, iosContext);
    await newUser(device, USERNAME.ALICE, { saveUserData: false });
    return { device };
  });
  await test.step('Verify Donate CTA does not show', async () => {
    await device.waitForTextElementToBePresent(new PlusButton(device));
    await device.verifyElementNotPresent({ ...new CTAHeading(device).build(), maxWait: 5_000 });
  });
  await test.step(TestSteps.SETUP.CLOSE_APP, async () => {
    await closeApp(device);
  });
}
