# Versuch: kleinsten Kurzbefehl schreiben, um „shortcuts sign“ auf dem GitHub-Mac zu prüfen
import plistlib
w = {"WFWorkflowActions": [{"WFWorkflowActionIdentifier": "is.workflow.actions.gettext",
       "WFWorkflowActionParameters": {"WFTextActionText": "Kraftbuch"}}],
     "WFWorkflowClientVersion": "2605.0.5", "WFWorkflowMinimumClientVersion": 900, "WFWorkflowMinimumClientVersionString": "900",
     "WFWorkflowIcon": {"WFWorkflowIconStartColor": 4282601983, "WFWorkflowIconGlyphNumber": 59511},
     "WFWorkflowImportQuestions": [], "WFWorkflowInputContentItemClasses": [], "WFWorkflowOutputContentItemClasses": [],
     "WFWorkflowTypes": [], "WFWorkflowHasShortcutInputVariables": False}
with open("test.shortcut", "wb") as f: plistlib.dump(w, f, fmt=plistlib.FMT_BINARY)
