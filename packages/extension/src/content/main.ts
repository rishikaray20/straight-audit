// The reader that is put on the pages of a shop while it is recorded. It shares the page with the shop's own
// scripts but none of their variables.
import { linkAttribution, portOf, randomChannel, watch } from '@straight-audit/capture';
import type { ToPage } from '../messages/to-page.ts';
import { follow } from './follow.ts';
import { closedFrames, reportsForItself } from './frames.ts';
import { createShadowOf } from './shadow.ts';

declare global {
  /** Each frame has its own, so that the page around it can ask who put something there. */
  var straightAuditLink: ReturnType<typeof linkAttribution> | undefined;
}

if (!globalThis.straightAuditLink) {
  // Agreed with the hook before any script of the page has run, and before anything here can wait.
  const attribution = linkAttribution(window, randomChannel());
  globalThis.straightAuditLink = attribution;
  if (reportsForItself(window))
    void follow({
      win: window,
      ...{
        attribution,
        watch,
        shadowOf: createShadowOf(() => performance.now()),
        framesIn: (doc) => closedFrames(doc, portOf),
      },
      attributionIn: (win) => win.straightAuditLink,
      send: (message) => chrome.runtime.sendMessage(message),
      listen: (answer) => {
        chrome.runtime.onMessage.addListener((request: ToPage, sender, reply) => {
          if (sender.id === chrome.runtime.id) reply(answer(request));
        });
      },
    });
}
