// SPDX-License-Identifier: GPL-3.0-or-later
import { ON_ACTION_CALLBACK, ON_LOAD_CALLBACK } from "../shared/protocol.js";

/**
 * Static CustomUI definition for the Zotero ribbon tab.
 * Text-only buttons are intentional for v0.1: WPS renders static labels
 * reliably and `imageMso` ids are not recognised by WPS.
 */
export const RIBBON_CONFIG = Object.freeze({
  tab: Object.freeze({ id: "ZotWispTab", label: "Zotero" }),
  onAction: ON_ACTION_CALLBACK,
  onLoad: ON_LOAD_CALLBACK,
  groups: Object.freeze([
    Object.freeze({
      id: "ZotWispCitationGroup",
      label: "Zotero",
      buttons: Object.freeze([
        Object.freeze({ id: "ZotWispAddEditCitation", label: "Add/Edit Citation", size: "large" }),
        Object.freeze({
          id: "ZotWispAddEditBibliography",
          label: "Add/Edit Bibliography",
          size: "large",
        }),
      ]),
    }),
    Object.freeze({
      id: "ZotWispNotesGroup",
      label: "Notes",
      buttons: Object.freeze([
        Object.freeze({ id: "ZotWispAddNote", label: "Add Note", size: "normal" }),
        Object.freeze({ id: "ZotWispAddAnnotation", label: "Add Annotation", size: "normal" }),
      ]),
    }),
    Object.freeze({
      id: "ZotWispDocumentGroup",
      label: "Document",
      buttons: Object.freeze([
        Object.freeze({
          id: "ZotWispDocumentPreferences",
          label: "Document Preferences",
          size: "normal",
        }),
        Object.freeze({ id: "ZotWispRefresh", label: "Refresh", size: "normal" }),
        Object.freeze({ id: "ZotWispUnlinkCitations", label: "Unlink Citations", size: "normal" }),
      ]),
    }),
  ]),
});
