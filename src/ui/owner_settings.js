/* Settings of whoever publishes OpticEZ. This is the only place where the public repository is named.

   repository: 'owner/name' of the project on GitHub. If you publish your own copy, put your repository here, or
   leave it empty (''): feedback then works through local files and a copied report, and no button to GitHub is
   shown. When it is set, the Feedback window offers a button that opens the matching issue form on github.com
   in a new tab. Nothing is ever sent by OpticEZ itself: the person pastes and submits the report. */
(function (root) {
  'use strict';
  root.AT = root.AT || {};
  root.AT.owner = { repository: 'MR-AMJAD/OpticEZ' };
})(globalThis);
