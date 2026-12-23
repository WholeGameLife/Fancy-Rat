import { Color, Label, Layers, Node } from 'cc';
import { HudRoot } from './HudRoot';
import { ensureUITransform } from './HudNodeUtils';
import { HUD_DRAWER_ENTRIES, HUD_METRICS } from './HudTheme';
import { BottomNavBar } from './regions/BottomNavBar';
import { GoalTrackerBar } from './regions/GoalTrackerBar';
import { LiveFeedBanner } from './regions/LiveFeedBanner';
import { PrimaryFabButton } from './regions/PrimaryFabButton';
import { RightDrawerTray } from './regions/RightDrawerTray';
import { TopStatusBar } from './regions/TopStatusBar';

function outlineColor(): Color {
    return new Color(90, 64, 50, 255);
}

function createUINode(name: string, parent: Node): Node {
    const node = new Node(name);
    node.layer = Layers.Enum.UI_2D;
    node.parent = parent;
    ensureUITransform(node);
    return node;
}

function createSlot(name: string, parent: Node, width: number, height: number): Node {
    const node = createUINode(name, parent);
    const transform = ensureUITransform(node);
    transform.setAnchorPoint(0, 1);
    transform.setContentSize(width, height);
    return node;
}

function createLabel(
    name: string,
    parent: Node,
    text: string,
    fontSize: number,
    width: number,
    height: number,
): Label {
    const node = createUINode(name, parent);
    ensureUITransform(node).setContentSize(width, height);
    const label = node.addComponent(Label);
    label.string = text;
    label.fontSize = fontSize;
    label.lineHeight = Math.round(fontSize * 1.25);
    label.color = outlineColor();
    return label;
}

function centerInSlot(labelNode: Node, slotWidth: number, slotHeight: number): void {
    ensureUITransform(labelNode).setAnchorPoint(0.5, 0.5);
    labelNode.setPosition(slotWidth / 2, -slotHeight / 2, 0);
}

/**
 * Programmatically assembles the portrait five-zone HUD node hierarchy under a Canvas node.
 * This is the reference hierarchy: artists can mirror the same structure in a .prefab,
 * and engineers can call this in a dev scene to preview layout before art is ready.
 *
 * Hierarchy:
 * ui_hud_root [HudRoot]
 * ├── ui_hud_top_status [TopStatusBar]
 * │   ├── ui_hud_level_badge + lbl_level
 * │   ├── ui_hud_currency_pill + lbl_happy_poop
 * │   ├── btn_currency_plus
 * │   ├── ui_hud_rate_pill + lbl_rate
 * │   ├── ui_hud_rat_capacity_pill + lbl_rats
 * │   ├── ui_hud_facility_pill + lbl_facility
 * │   ├── ui_hud_secondary_pill + lbl_nut_token
 * │   ├── btn_secondary_plus
 * │   └── btn_settings (+ ui_settings_red_dot)
 * ├── ui_hud_live_feed [LiveFeedBanner]
 * │   └── ui_toast_row_0..1 + lbl_toast_0..1
 * ├── ui_hud_right_drawer [RightDrawerTray]
 * │   ├── ui_drawer_expanded
 * │   │   ├── ui_drawer_header + lbl_drawer_title
 * │   │   ├── ui_drawer_entry_0..3 + lbl_drawer_entry_0..3 + ui_drawer_entry_dot_0..3
 * │   │   └── ui_drawer_collapse_btn
 * │   └── ui_drawer_collapsed
 * ├── ui_hud_goal_bar [GoalTrackerBar]
 * │   ├── ui_goal_icon
 * │   ├── lbl_goal_title
 * │   ├── lbl_goal_progress
 * │   ├── ui_goal_progress_fill
 * │   ├── ui_goal_claim_badge
 * │   └── btn_goal_hit_area
 * ├── ui_hud_bottom_nav [BottomNavBar]
 * │   └── ui_nav_shop / ui_nav_codex / ui_nav_rats / ui_nav_decor (+ label, red dot)
 * └── ui_hud_primary_fab [PrimaryFabButton]
 *     └── ui_fab_visual (+ lbl_fab_mode)
 */
export function assembleHudHierarchy(canvasNode: Node): { root: Node; hud: HudRoot } {
    const root = createUINode('ui_hud_root', canvasNode);
    const hud = root.addComponent(HudRoot);

    // ---- Zone 1: TopStatusBar ----
    const topNode = createSlot('ui_hud_top_status', root, HUD_METRICS.designWidth - 40, 96);
    const top = topNode.addComponent(TopStatusBar);
    const badge = createSlot('ui_hud_level_badge', topNode, 96, 96);
    const badgeLabel = createLabel('lbl_level', badge, '1', 32, 60, 40);
    centerInSlot(badgeLabel.node, 96, 96);
    top.badgeNode = badge;
    top.badgeLevelLabel = badgeLabel;

    const currencyPill = createSlot('ui_hud_currency_pill', topNode, 228, 48);
    const currencyLabel = createLabel('lbl_happy_poop', currencyPill, '120', 26, 130, 32);
    centerInSlot(currencyLabel.node, 228, 48);
    top.currencyPillNode = currencyPill;
    top.currencyLabel = currencyLabel;

    const currencyPlus = createSlot('btn_currency_plus', topNode, HUD_METRICS.minTouchDesign, HUD_METRICS.minTouchDesign);
    const currencyPlusLabel = createLabel('lbl_plus_1', currencyPlus, '+', 34, 48, 48);
    centerInSlot(currencyPlusLabel.node, HUD_METRICS.minTouchDesign, HUD_METRICS.minTouchDesign);
    top.currencyPlusButton = currencyPlus;

    const ratePill = createSlot('ui_hud_rate_pill', topNode, 200, 40);
    const rateLabel = createLabel('lbl_rate', ratePill, '0/时', 24, 140, 30);
    centerInSlot(rateLabel.node, 200, 40);
    top.ratePillNode = ratePill;
    top.rateLabel = rateLabel;

    const ratPill = createSlot('ui_hud_rat_capacity_pill', topNode, 112, 44);
    const ratLabel = createLabel('lbl_rats', ratPill, '1/6', 24, 80, 30);
    centerInSlot(ratLabel.node, 112, 44);
    top.statusPillTopNode = ratPill;
    top.ratCountLabel = ratLabel;

    const facilityPill = createSlot('ui_hud_facility_pill', topNode, 112, 40);
    const facilityLabel = createLabel('lbl_facility', facilityPill, '0/1', 24, 90, 30);
    centerInSlot(facilityLabel.node, 112, 40);
    top.statusPillBottomNode = facilityPill;
    top.facilityLabel = facilityLabel;

    const secondaryPill = createSlot('ui_hud_secondary_pill', topNode, 148, 44);
    const secondaryLabel = createLabel('lbl_nut_token', secondaryPill, '0', 24, 74, 30);
    centerInSlot(secondaryLabel.node, 148, 44);
    top.secondaryPillNode = secondaryPill;
    top.nutTokenLabel = secondaryLabel;

    const secondaryPlus = createSlot('btn_secondary_plus', topNode, HUD_METRICS.minTouchDesign, HUD_METRICS.minTouchDesign);
    const secondaryPlusLabel = createLabel('lbl_plus_2', secondaryPlus, '+', 34, 48, 48);
    centerInSlot(secondaryPlusLabel.node, HUD_METRICS.minTouchDesign, HUD_METRICS.minTouchDesign);
    top.secondaryPlusButton = secondaryPlus;

    const settings = createSlot('btn_settings', topNode, HUD_METRICS.minTouchDesign, HUD_METRICS.minTouchDesign);
    const settingsLabel = createLabel('lbl_settings', settings, '设', 26, 56, 40);
    centerInSlot(settingsLabel.node, HUD_METRICS.minTouchDesign, HUD_METRICS.minTouchDesign);
    const settingsDot = createSlot('ui_settings_red_dot', settings, 20, 20);
    settingsDot.setPosition(58, -8, 0);
    settingsDot.active = false;
    top.settingsButton = settings;
    top.settingsRedDot = settingsDot;
    hud.topStatusBar = top;

    // ---- Zone 2: LiveFeedBanner ----
    const feedNode = createSlot('ui_hud_live_feed', root, 330, 120);
    const liveFeed = feedNode.addComponent(LiveFeedBanner);
    for (let i = 0; i < HUD_METRICS.liveFeedMaxVisible; i += 1) {
        const row = createSlot(`ui_toast_row_${i}`, feedNode, 330, 56);
        const label = createLabel(`lbl_toast_${i}`, row, '', HUD_METRICS.minBodyFontSize, 300, 36);
        centerInSlot(label.node, 330, 56);
        liveFeed.rowNodes.push(row);
        liveFeed.rowLabels.push(label);
    }
    hud.liveFeed = liveFeed;

    // ---- Zone 3: RightDrawerTray ----
    const drawerNode = createSlot('ui_hud_right_drawer', root, 88, 550);
    const drawer = drawerNode.addComponent(RightDrawerTray);
    const drawerExpanded = createSlot('ui_drawer_expanded', drawerNode, 88, 550);
    const drawerHeader = createSlot('ui_drawer_header', drawerExpanded, 88, 92);
    const drawerTitle = createLabel('lbl_drawer_title', drawerHeader, '奖励中心', 20, 88, 28);
    centerInSlot(drawerTitle.node, 88, 92);
    drawer.headerNode = drawerHeader;
    drawer.expandedRoot = drawerExpanded;

    for (let i = 0; i < HUD_DRAWER_ENTRIES.length; i += 1) {
        const entry = HUD_DRAWER_ENTRIES[i];
        const entryNode = createSlot(`ui_drawer_entry_${i}`, drawerExpanded, 88, 88);
        const entryLabel = createLabel(`lbl_drawer_entry_${i}`, entryNode, entry.label, 20, 84, 28);
        centerInSlot(entryLabel.node, 88, 88);
        const dot = createSlot(`ui_drawer_entry_dot_${i}`, entryNode, 20, 20);
        dot.setPosition(62, -6, 0);
        dot.active = false;
        drawer.itemNodes.push(entryNode);
        drawer.itemLabels.push(entryLabel);
        drawer.itemRedDots.push(dot);
    }

    const collapseBtn = createSlot('ui_drawer_collapse_btn', drawerExpanded, 88, 88);
    const collapseLabel = createLabel('lbl_drawer_collapse', collapseBtn, '收起', 20, 80, 28);
    centerInSlot(collapseLabel.node, 88, 88);
    drawer.collapseButton = collapseBtn;

    const collapsed = createSlot('ui_drawer_collapsed', drawerNode, 88, 112);
    collapsed.setPosition(24, 0, 0);
    const expandLabel = createLabel('lbl_drawer_expand', collapsed, '展开', 18, 64, 28);
    centerInSlot(expandLabel.node, 88, 112);
    drawer.collapsedRoot = collapsed;
    hud.drawer = drawer;

    // ---- Zone 4: GoalTrackerBar ----
    const goalNode = createSlot('ui_hud_goal_bar', root, 340, 64);
    const goal = goalNode.addComponent(GoalTrackerBar);
    const goalIcon = createSlot('ui_goal_icon', goalNode, 56, 56);
    const goalIconLabel = createLabel('lbl_goal_icon', goalIcon, '便签', 16, 52, 24);
    centerInSlot(goalIconLabel.node, 56, 56);
    goal.iconNode = goalIcon;

    const goalTitle = createLabel('lbl_goal_title', goalNode, '', 22, 250, 28);
    ensureUITransform(goalTitle.node).setAnchorPoint(0, 1);
    goalTitle.node.setPosition(62, -8, 0);
    goal.titleLabel = goalTitle;

    const goalProgress = createLabel('lbl_goal_progress', goalNode, '0/1', 22, 70, 26);
    ensureUITransform(goalProgress.node).setAnchorPoint(0, 1);
    goalProgress.node.setPosition(250, -32, 0);
    goal.progressLabel = goalProgress;

    const goalFill = createSlot('ui_goal_progress_fill', goalNode, 250, 8);
    goalFill.setPosition(62, -52, 0);
    goal.progressFillNode = goalFill;

    const claimBadge = createSlot('ui_goal_claim_badge', goalNode, 24, 24);
    claimBadge.setPosition(310, -8, 0);
    claimBadge.active = false;
    goal.claimBadgeNode = claimBadge;

    const goalHit = createSlot('btn_goal_hit_area', goalNode, 340, HUD_METRICS.minTouchDesign);
    goal.hitAreaNode = goalHit;
    hud.goalBar = goal;

    // ---- Zone 5a: BottomNavBar ----
    const navNode = createSlot('ui_hud_bottom_nav', root, HUD_METRICS.designWidth - 40, 96);
    const nav = navNode.addComponent(BottomNavBar);
    const tabAssets = ['shop', 'codex', 'rats', 'decor'];
    const tabLabels = ['商店', '图鉴', '鼠鼠', '装修'];
    for (let i = 0; i < 4; i += 1) {
        const button = createSlot(`ui_nav_${tabAssets[i]}`, navNode, 96, 96);
        const label = createLabel(`lbl_nav_${tabAssets[i]}`, button, tabLabels[i], HUD_METRICS.minButtonFontSize, 96, 32);
        ensureUITransform(label.node).setAnchorPoint(0, 1);
        label.node.setPosition(0, -60, 0);
        const dot = createSlot(`ui_nav_${tabAssets[i]}_dot`, button, 20, 20);
        dot.setPosition(68, -6, 0);
        dot.active = false;
        nav.buttonNodes.push(button);
        nav.buttonLabels.push(label);
        nav.redDots.push(dot);
    }
    hud.bottomNav = nav;

    // ---- Zone 5b: PrimaryFabButton ----
    const fabNode = createSlot('ui_hud_primary_fab', root, 148, 148);
    const fab = fabNode.addComponent(PrimaryFabButton);
    const fabVisual = createUINode('ui_fab_visual', fabNode);
    const fabTransform = ensureUITransform(fabVisual);
    fabTransform.setAnchorPoint(0.5, 0.5);
    fabTransform.setContentSize(148, 148);
    const fabLabel = createLabel('lbl_fab_mode', fabVisual, '关笼', 26, 120, 34);
    fabLabel.node.setPosition(0, 0, 0);
    fab.visualNode = fabVisual;
    fab.modeLabel = fabLabel;
    hud.primaryFab = fab;

    hud.rebindHierarchy();
    return { root, hud };
}
