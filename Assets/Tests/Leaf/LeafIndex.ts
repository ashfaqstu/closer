import { scenariosIndex } from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator";
import { ScenarioMetadata } from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata";
import { C1ConsentScenario } from "./C1ConsentScenario";
import { C2ThankYouPathScenario } from "./C2ThankYouPathScenario";
import { C3PartnerSignsScenario } from "./C3PartnerSignsScenario";
import { C4ConfirmEchoScenario } from "./C4ConfirmEchoScenario";
import { C5StopClearsScenario } from "./C5StopClearsScenario";
import { C6ReachScenario } from "./C6ReachScenario";
import { L1LiveSessionScenario } from "./L1LiveSessionScenario";
import { L2LiveLettersScenario } from "./L2LiveLettersScenario";
import { L3PracticeScenario } from "./L3PracticeScenario";
import { LShowScenario } from "./LShowScenario";

/** One scenario per done criterion in devpost/design-brief.md, in order, plus IK reach, plus the Closer Live (webcam) flow. */
@component
export class LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenariosIndex: ScenarioMetadata[] = [
    { id: "c1-consent", typename: C1ConsentScenario.getTypeName() },
    { id: "c2-thank-you-path", typename: C2ThankYouPathScenario.getTypeName() },
    { id: "c3-partner-signs", typename: C3PartnerSignsScenario.getTypeName() },
    { id: "c4-confirm-echo", typename: C4ConfirmEchoScenario.getTypeName() },
    { id: "c5-stop-clears", typename: C5StopClearsScenario.getTypeName() },
    { id: "c6-ik-reach", typename: C6ReachScenario.getTypeName() },
    { id: "l1-live-session", typename: L1LiveSessionScenario.getTypeName() },
    { id: "l2-live-letters", typename: L2LiveLettersScenario.getTypeName() },
    { id: "l3-practice", typename: L3PracticeScenario.getTypeName() },
    {
      id: "show-live-screen",
      typename: LShowScenario.getTypeName(),
      parameters: { screen: { default: "name", type: "enum", options: ["consent", "you", "name", "them", "unclear", "confirmed", "practice"] } },
    },
  ];
}
