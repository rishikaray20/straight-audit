// The hook alone, for the extension's script in the page's own world.
import { installLinkedHook } from './attribution/watch-page.ts';

installLinkedHook(window);
