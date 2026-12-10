import { test, type TestInfo } from '@playwright/test';
import { USERNAME } from '@session-foundation/qa-seeder';

import { getCommunities } from '../../../constants/community';
import { tStripped } from '../../../localizer/lib';
import { TestSteps } from '../../../types/allure';
import { DeviceWrapper } from '../../../types/DeviceWrapper';
import { bothPlatformsIt } from '../../../types/sessionIt';
import { DeleteMessageConfirmationModal, DeleteMessageLocally } from '../../locators';
import { EmptyConversation, MessageBody } from '../../locators/conversation';
import { CancelSearchButton, NoteToSelfOption } from '../../locators/global_search';
import { ConversationItem, PlusButton, SearchButton } from '../../locators/home';
import { RecoveryPhraseContainer, RevealRecoveryPhraseButton } from '../../locators/settings';
import { joinCommunity } from '../../utils/community';
import { newUser } from '../../utils/create_account';
import {
  closeApp,
  openAppOnPlatformSingleDevice,
  SupportedPlatformsType,
} from '../../utils/open_app';

/**
 * The banner appears once the user has sent this many messages in 1:1 conversations, groups or Note to
 * Self. Community messages do not count. Reaching the threshold sets a local flag, so the banner stays
 * until the recovery password is viewed even if the count later drops.
 */
const SENT_MESSAGES_FOR_BANNER = 5;

bothPlatformsIt({
  title: 'Recovery password banner only shows after 5 sent messages',
  risk: 'medium',
  testCb: bannerShowsAfterFiveSent,
  countOfDevicesNeeded: 1,
  communityRooms: 1,
  allureSuites: {
    parent: 'Settings',
    suite: 'Recovery Password',
  },
  allureDescription:
    'Verifies that the recovery password banner stays hidden until the user has sent 5 messages, and that messages sent in a community do not count towards them.',
});

bothPlatformsIt({
  title: 'Recovery password banner disappears after being opened',
  risk: 'medium',
  testCb: bannerDisappearsAfterOpened,
  countOfDevicesNeeded: 1,
  allureSuites: {
    parent: 'Settings',
    suite: 'Recovery Password',
  },
  allureDescription: 'Verifies that the recovery password banner disappears after first opened.',
});

bothPlatformsIt({
  title: 'Recovery password banner persists after a sent message is deleted',
  risk: 'medium',
  testCb: bannerPersists,
  countOfDevicesNeeded: 1,
  allureSuites: {
    parent: 'Settings',
    suite: 'Recovery Password',
  },
  allureDescription:
    'Verifies that the recovery password banner does not disappear when deleting a message takes the sent count back below 5.',
});

async function bannerShouldNotShow(device: DeviceWrapper) {
  await device.waitForTextElementToBePresent(new PlusButton(device));
  await device.waitForElementToBeGone(new RevealRecoveryPhraseButton(device));
  device.log('On home screen, banner did not appear');
}

async function bannerShouldShow(device: DeviceWrapper) {
  await device.waitForTextElementToBePresent(new PlusButton(device));
  await device.waitForTextElementToBePresent(new RevealRecoveryPhraseButton(device));
  device.log('On home screen, banner appeared');
}

function noteToSelfMessage(index: number) {
  return `Note to Self ${index}`;
}

/**
 * Sends messages `from`..`to` (inclusive) to Note to Self and returns to the home screen. The first
 * visit opens Note to Self through search, because it is not listed until it holds a message.
 */
async function sendToNoteToSelf(device: DeviceWrapper, from: number, to: number) {
  const viaSearch = from === 1;
  if (viaSearch) {
    await device.clickOnElementAll(new SearchButton(device));
    await device.clickOnElementAll(new NoteToSelfOption(device));
    await device.waitForTextElementToBePresent(new EmptyConversation(device));
  } else {
    await device.clickOnElementAll(new ConversationItem(device, tStripped('noteToSelf')));
  }
  for (let i = from; i <= to; i++) {
    await device.sendMessage(noteToSelfMessage(i));
  }
  await device.navigateBack();
  if (viaSearch) {
    await device.clickOnElementAll(new CancelSearchButton(device));
  }
}

async function newUserWithFiveSent(platform: SupportedPlatformsType, testInfo: TestInfo) {
  const { device } = await test.step(TestSteps.SETUP.NEW_USER, async () => {
    const { device } = await openAppOnPlatformSingleDevice(platform, testInfo);
    await newUser(device, USERNAME.ALICE, { saveUserData: false });
    return { device };
  });
  await test.step(`Send ${SENT_MESSAGES_FOR_BANNER} messages to Note to Self`, async () => {
    await sendToNoteToSelf(device, 1, SENT_MESSAGES_FOR_BANNER);
    await bannerShouldShow(device);
  });
  return device;
}

async function bannerShowsAfterFiveSent(platform: SupportedPlatformsType, testInfo: TestInfo) {
  const community = Object.values(getCommunities())[0];
  const { device } = await test.step(TestSteps.SETUP.NEW_USER, async () => {
    const { device } = await openAppOnPlatformSingleDevice(platform, testInfo);
    await newUser(device, USERNAME.ALICE, { saveUserData: false });
    return { device };
  });
  await test.step('Verify the banner does not show on a new account', async () => {
    await bannerShouldNotShow(device);
  });
  await test.step(`Send ${SENT_MESSAGES_FOR_BANNER} messages to a community, verify no banner`, async () => {
    await joinCommunity(device, community.link, community.name);
    for (let i = 1; i <= SENT_MESSAGES_FOR_BANNER; i++) {
      await device.sendMessage(`Community ${i}`);
    }
    await device.navigateBack();
    await bannerShouldNotShow(device);
  });
  await test.step(`Send ${SENT_MESSAGES_FOR_BANNER - 1} messages to Note to Self, verify no banner`, async () => {
    await sendToNoteToSelf(device, 1, SENT_MESSAGES_FOR_BANNER - 1);
    await bannerShouldNotShow(device);
  });
  await test.step(`Send message ${SENT_MESSAGES_FOR_BANNER}, verify the banner shows`, async () => {
    await sendToNoteToSelf(device, SENT_MESSAGES_FOR_BANNER, SENT_MESSAGES_FOR_BANNER);
    await bannerShouldShow(device);
  });
  await test.step(TestSteps.SETUP.CLOSE_APP, async () => {
    await closeApp(device);
  });
}

async function bannerDisappearsAfterOpened(platform: SupportedPlatformsType, testInfo: TestInfo) {
  const device = await newUserWithFiveSent(platform, testInfo);
  await test.step('Open the banner, verify it does not reappear', async () => {
    await device.clickOnElementAll(new RevealRecoveryPhraseButton(device));
    await device.waitForTextElementToBePresent(new RecoveryPhraseContainer(device));
    await device.navigateBack();
    await bannerShouldNotShow(device);
  });
  await test.step(TestSteps.SETUP.CLOSE_APP, async () => {
    await closeApp(device);
  });
}

async function bannerPersists(platform: SupportedPlatformsType, testInfo: TestInfo) {
  const device = await newUserWithFiveSent(platform, testInfo);
  await test.step('Delete a sent message, verify the banner persists', async () => {
    await device.clickOnElementAll(new ConversationItem(device, tStripped('noteToSelf')));
    await device.longPressMessage(
      new MessageBody(device, noteToSelfMessage(SENT_MESSAGES_FOR_BANNER))
    );
    await device.clickOnByAccessibilityID('Delete message');
    await device.clickOnElementAll(new DeleteMessageLocally(device));
    await device.clickOnElementAll(new DeleteMessageConfirmationModal(device));
    await device.waitForElementToBeGone(
      new MessageBody(device, noteToSelfMessage(SENT_MESSAGES_FOR_BANNER))
    );
    await device.navigateBack();
    await bannerShouldShow(device);
  });
  await test.step(TestSteps.SETUP.CLOSE_APP, async () => {
    await closeApp(device);
  });
}
