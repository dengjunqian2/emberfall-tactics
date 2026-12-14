// Emberfall Tactics — game data: terrain, classes, enemies, skills,
// equipment, campaign chapters, achievements and bilingual strings.
// Everything is plain data; the engine in engine.js interprets it.
'use strict';

/* ================= terrain =================
   cost: movement points to enter (99 = impassable)
   cover: hit-chance reduction for a defender standing here (0..1)
   height: elevation level for high-ground bonuses
   avoid: extra dodge, heal: hp restored at turn start, dps: damage per turn */
const TERRAIN = {
  plain:   { id:'plain',   icon:'·', name:{en:'Plain',zh:'平原'},        cost:1,  cover:0,    height:0, color:'#5d7040', color2:'#54663a' },
  road:    { id:'road',    icon:'=', name:{en:'Road',zh:'道路'},         cost:1,  cover:0,    height:0, color:'#8a7350', color2:'#7d6847' },
  forest:  { id:'forest',  icon:'♣', name:{en:'Forest',zh:'森林'},       cost:2,  cover:0.20, height:0, color:'#33512e', color2:'#2c4728', avoid:0.10 },
  hill:    { id:'hill',    icon:'▲', name:{en:'Hill',zh:'山丘'},         cost:2,  cover:0.10, height:1, color:'#7a6a45', color2:'#6e5f3d' },
  mountain:{ id:'mountain',icon:'⛰', name:{en:'Mountain',zh:'山地'},     cost:3,  cover:0.15, height:2, color:'#6e6a63', color2:'#615d57' },
  river:   { id:'river',   icon:'≈', name:{en:'River',zh:'河流'},        cost:99, cover:0,    height:0, color:'#2e5d7d', color2:'#29536f' },
  bridge:  { id:'bridge',  icon:'≡', name:{en:'Bridge',zh:'桥梁'},       cost:1,  cover:0,    height:0, color:'#8a6a42', color2:'#7a5d38' },
  ruins:   { id:'ruins',   icon:'⌂', name:{en:'Ruins',zh:'废墟'},        cost:2,  cover:0.35, height:0, color:'#6b6259', color2:'#5f574e' },
  wall:    { id:'wall',    icon:'▦', name:{en:'Fort Wall',zh:'城墙'},    cost:99, cover:0.40, height:1, color:'#57504a', color2:'#4c4640' },
  swamp:   { id:'swamp',   icon:'≋', name:{en:'Swamp',zh:'沼泽'},        cost:3,  cover:0.05, height:0, color:'#46543a', color2:'#3d4a33', dps:2 },
  village: { id:'village', icon:'⌘', name:{en:'Village',zh:'村庄据点'},  cost:1,  cover:0.25, height:0, color:'#7d6a3f', color2:'#70603a', heal:6 },
  lava:    { id:'lava',    icon:'♨', name:{en:'Lava',zh:'熔岩'},         cost:99, cover:0,    height:0, color:'#a83c14', color2:'#93330f', dps:8 },
  snow:    { id:'snow',    icon:'❄', name:{en:'Snowfield',zh:'雪原'},    cost:2,  cover:0,    height:0, color:'#b9c4c9', color2:'#aab6bc' },
  ice:     { id:'ice',     icon:'◇', name:{en:'Frozen Lake',zh:'冰湖'},  cost:1,  cover:0,    height:0, color:'#8fb6c4', color2:'#80a6b5' },
  ember:   { id:'ember',   icon:'✺', name:{en:'Ember Ground',zh:'余烬地'},cost:2, cover:0,    height:0, color:'#5c3a26', color2:'#51331f', dps:3 },
  chest:   { id:'chest',   icon:'▣', name:{en:'Treasure Chest',zh:'宝箱'},cost:1, cover:0.10, height:0, color:'#6e5a30', color2:'#635128' },
};
const TERRAIN_ORDER = ['plain','road','forest','hill','mountain','river','bridge','ruins','wall','swamp','village','lava','snow','ice','ember','chest'];

/* ================= status effects ================= */
const STATUS = {
  poison: { icon:'☠', name:{en:'Poisoned',zh:'中毒'},  desc:{en:'Loses HP each turn.',zh:'每回合损失生命。'} },
  burn:   { icon:'🔥',name:{en:'Burning',zh:'燃烧'},   desc:{en:'Takes fire damage each turn.',zh:'每回合受到火焰伤害。'} },
  freeze: { icon:'❄', name:{en:'Frozen',zh:'冰冻'},    desc:{en:'Cannot move; easier to hit.',zh:'无法移动，更容易被命中。'} },
  stun:   { icon:'✦', name:{en:'Stunned',zh:'眩晕'},   desc:{en:'Skips its next action.',zh:'跳过下一次行动。'} },
  bleed:  { icon:'🩸',name:{en:'Bleeding',zh:'流血'},  desc:{en:'Loses HP when it moves.',zh:'移动时损失生命。'} },
  shield: { icon:'🛡',name:{en:'Shielded',zh:'护盾'},  desc:{en:'Absorbs damage before HP.',zh:'先于生命吸收伤害。'} },
  haste:  { icon:'➤', name:{en:'Hastened',zh:'加速'},  desc:{en:'+2 movement.',zh:'移动力 +2。'} },
  stealth:{ icon:'◐', name:{en:'Stealthed',zh:'隐身'}, desc:{en:'Enemies rarely target it; next strike crits.',zh:'敌人很少攻击它；下一次攻击必暴击。'} },
  taunt:  { icon:'⚑', name:{en:'Taunting',zh:'嘲讽'},  desc:{en:'Nearby enemies must attack it.',zh:'附近敌人必须攻击它。'} },
  fear:   { icon:'☾', name:{en:'Feared',zh:'恐惧'},    desc:{en:'Attack and hit chance reduced.',zh:'攻击与命中下降。'} },
  regen:  { icon:'✚', name:{en:'Regenerating',zh:'再生'},desc:{en:'Recovers HP each turn.',zh:'每回合恢复生命。'} },
  marked: { icon:'◎', name:{en:'Marked',zh:'标记'},    desc:{en:'Takes +25% damage.',zh:'受到的伤害 +25%。'} },
};

/* ================= skills =================
   shape: single | cross | circle | line | fan | self | ally
   kind: damage | heal | buff | debuff | summon | teleport            */
function skill(id, icon, en, zh, cd, range, shape, kind, power, extra) {
  return Object.assign({ id, icon, name:{en,zh}, cd, range, shape, kind, power }, extra || {});
}

const CLASSES = [
  { id:'knight', icon:'♞', color:'#4a6fa5', name:{en:'Knight',zh:'骑士'}, hero:{en:'Ser Brann',zh:'布兰爵士'},
    hp:46, atk:11, def:7, spd:5, mov:4, rng:1, hit:0.86, crit:0.08,
    desc:{en:'Armoured anchor. Taunts enemies and shrugs off blows that would fell anyone else.',zh:'重甲支柱。嘲讽敌人，硬抗足以击倒任何人的重击。'},
    passive:{en:'Bulwark: adjacent allies take 2 less damage.',zh:'壁垒：相邻友军受到的伤害 -2。'},
    skills:[
      skill('shieldbash','🛡','Shield Bash','盾击',2,1,'single','damage',0.8,{status:'stun',statusTurns:1,desc:{en:'80% damage and stuns for 1 turn.',zh:'80% 伤害并眩晕 1 回合。'}}),
      skill('taunt','⚑','War Taunt','战吼嘲讽',3,0,'self','buff',0,{status:'taunt',statusTurns:2,selfShield:10,desc:{en:'Taunt nearby foes for 2 turns; gain 10 shield.',zh:'嘲讽附近敌人 2 回合；获得 10 点护盾。'}}),
      skill('charge','➤','Lance Charge','长枪冲锋',3,3,'line','damage',1.35,{desc:{en:'Charge in a line for 135% damage.',zh:'直线冲锋，造成 135% 伤害。'}}),
      skill('aegis','✚','Aegis of Dawn','黎明神盾',4,0,'circle','buff',0,{radius:1,status:'shield',statusTurns:2,shieldAmt:12,desc:{en:'Shield self and adjacent allies for 12.',zh:'为自己与相邻友军提供 12 点护盾。'}}),
    ]},
  { id:'sword', icon:'⚔', color:'#b0572f', name:{en:'Blademaster',zh:'剑士'}, hero:{en:'Kael the Ember',zh:'余烬凯尔'},
    hp:36, atk:14, def:4, spd:8, mov:5, rng:1, hit:0.90, crit:0.18,
    desc:{en:'Balanced duellist. Fast feet, faster blade, and a second strike when it matters.',zh:'均衡的决斗者。步法快，剑更快，关键时刻还能连击。'},
    passive:{en:'Riposte: counterattacks melee attackers for 50%.',zh:'招架反击：对近战攻击者反击 50% 伤害。'},
    skills:[
      skill('double','⚔','Twin Fang','双牙连斩',2,1,'single','damage',0.75,{hits:2,desc:{en:'Strike twice for 75% damage each.',zh:'连击两次，每次 75% 伤害。'}}),
      skill('whirl','◎','Whirlwind','旋风斩',3,0,'circle','damage',0.9,{radius:1,desc:{en:'90% damage to all adjacent enemies.',zh:'对所有相邻敌人造成 90% 伤害。'}}),
      skill('dash','➤','Ember Dash','余烬突进',3,0,'self','buff',0,{status:'haste',statusTurns:2,desc:{en:'Gain haste (+2 movement) for 2 turns.',zh:'获得加速（移动力 +2），持续 2 回合。'}}),
      skill('execute','✦','Execution','处决',4,1,'single','damage',1.1,{executeBonus:1.0,desc:{en:'110% damage, doubled against targets below 35% HP.',zh:'110% 伤害，对生命低于 35% 的目标翻倍。'}}),
    ]},
  { id:'archer', icon:'➶', color:'#4d7c4d', name:{en:'Ranger',zh:'弓手'}, hero:{en:'Wren of the Pines',zh:'松林雷恩'},
    hp:30, atk:12, def:3, spd:7, mov:5, rng:3, hit:0.88, crit:0.20,
    desc:{en:'Longbow scout. Arcs arrows over walls and marks prey for the whole squad.',zh:'长弓斥候。抛射越过城墙，为全队标记猎物。'},
    passive:{en:'High ground grants +1 range.',zh:'占据高地时射程 +1。'},
    skills:[
      skill('aimed','◎','Aimed Shot','瞄准射击',2,4,'single','damage',1.25,{hitBonus:0.25,desc:{en:'125% damage with +25% hit chance, range 4.',zh:'125% 伤害，命中 +25%，射程 4。'}}),
      skill('volley','☂','Arrow Volley','箭雨',3,3,'circle','damage',0.8,{radius:1,desc:{en:'Rain arrows on a 3×3 area for 80% damage.',zh:'对 3×3 区域降下箭雨，80% 伤害。'}}),
      skill('mark','✚','Hunter Mark','猎人标记',2,4,'single','debuff',0,{status:'marked',statusTurns:3,desc:{en:'Mark a target: it takes +25% damage for 3 turns.',zh:'标记目标：3 回合内受到的伤害 +25%。'}}),
      skill('pin','⚓','Pinning Shot','钉足箭',3,3,'single','damage',0.7,{status:'freeze',statusTurns:1,desc:{en:'70% damage and roots the target for 1 turn.',zh:'70% 伤害并定身目标 1 回合。'}}),
    ]},
  { id:'mage', icon:'✦', color:'#7a4fa3', name:{en:'Pyromancer',zh:'法师'}, hero:{en:'Isolde Ashveil',zh:'灰纱伊索尔德'},
    hp:27, atk:16, def:2, spd:6, mov:4, rng:3, hit:0.84, crit:0.12,
    desc:{en:'Battle mage of the ember court. Reshapes the field with fire, frost and storm.',zh:'余烬宫廷的战斗法师。以火焰、寒冰与风暴重塑战场。'},
    passive:{en:'Attacks ignore half of cover.',zh:'攻击无视一半掩体。'},
    skills:[
      skill('fireball','🔥','Fireball','火球术',2,3,'circle','damage',1.05,{radius:1,status:'burn',statusTurns:2,desc:{en:'105% fire damage in a cross blast; burns for 2 turns.',zh:'十字爆裂 105% 火焰伤害；燃烧 2 回合。'}}),
      skill('frost','❄','Frost Nova','冰霜新星',3,0,'circle','damage',0.75,{radius:1,status:'freeze',statusTurns:1,desc:{en:'75% damage to adjacent enemies and freezes them.',zh:'对相邻敌人造成 75% 伤害并冰冻。'}}),
      skill('chain','⚡','Chain Lightning','连锁闪电',3,3,'single','damage',1.0,{chain:2,desc:{en:'100% damage, chaining to 2 nearby enemies at 60%.',zh:'100% 伤害，并以 60% 连锁至附近 2 名敌人。'}}),
      skill('meteor','☄','Ember Meteor','余烬陨星',5,4,'circle','damage',1.6,{radius:2,desc:{en:'A meteor falls: 160% damage over a wide circle.',zh:'陨星坠落：大范围圆形 160% 伤害。'}}),
    ]},
  { id:'cleric', icon:'✚', color:'#b8a13c', name:{en:'Cleric',zh:'牧师'}, hero:{en:'Mother Sella',zh:'塞拉嬷嬷'},
    hp:32, atk:9, def:4, spd:6, mov:4, rng:2, hit:0.85, crit:0.06,
    desc:{en:'Field priest. Mends wounds, cleanses curses, and once per battle refuses a death.',zh:'随军祭司。疗伤、净化诅咒，每场战斗还能拒绝一次死亡。'},
    passive:{en:'Adjacent allies regenerate 3 HP per turn.',zh:'相邻友军每回合恢复 3 点生命。'},
    skills:[
      skill('mend','✚','Mend Wounds','治疗术',1,3,'ally','heal',16,{desc:{en:'Restore 16 HP to an ally.',zh:'为一名友军恢复 16 点生命。'}}),
      skill('radiance','☀','Radiance','圣光普照',3,0,'circle','heal',10,{radius:2,desc:{en:'Heal all allies within 2 tiles for 10.',zh:'治疗 2 格内所有友军 10 点。'}}),
      skill('cleanse','✧','Cleanse','净化',2,3,'ally','buff',0,{cleanse:true,shieldAmt:8,status:'shield',statusTurns:2,desc:{en:'Remove all debuffs and grant 8 shield.',zh:'移除全部负面状态并给予 8 点护盾。'}}),
      skill('smite','⚡','Smite','惩击',2,3,'single','damage',1.15,{desc:{en:'115% holy damage; double versus undead.',zh:'115% 神圣伤害；对亡灵翻倍。'}}),
    ]},
  { id:'rogue', icon:'◐', color:'#3f7d74', name:{en:'Shadowblade',zh:'盗贼'}, hero:{en:'Nyx Quickfingers',zh:'快手尼克斯'},
    hp:31, atk:13, def:3, spd:10, mov:6, rng:1, hit:0.92, crit:0.28,
    desc:{en:'Scout and cutpurse. Vanishes, reappears behind the line, and opens every locked chest.',zh:'斥候兼扒手。消失、出现在敌阵背后，并打开每一口锁着的宝箱。'},
    passive:{en:'Backstabs always crit and ignore cover.',zh:'背刺必暴击且无视掩体。'},
    skills:[
      skill('backstab','🗡','Backstab','背刺',2,1,'single','damage',1.3,{desc:{en:'130% damage; guaranteed crit from behind.',zh:'130% 伤害；从背后攻击必暴击。'}}),
      skill('vanish','◐','Vanish','消失',3,0,'self','buff',0,{status:'stealth',statusTurns:2,desc:{en:'Enter stealth for 2 turns.',zh:'进入隐身，持续 2 回合。'}}),
      skill('poisonblade','☠','Venom Blade','淬毒刃',2,1,'single','damage',0.85,{status:'poison',statusTurns:3,desc:{en:'85% damage and poisons for 3 turns.',zh:'85% 伤害并中毒 3 回合。'}}),
      skill('fan','✿','Fan of Knives','刀扇',3,0,'circle','damage',0.8,{radius:1,status:'bleed',statusTurns:2,desc:{en:'80% damage to adjacent enemies; causes bleeding.',zh:'对相邻敌人造成 80% 伤害并造成流血。'}}),
    ]},
  { id:'spear', icon:'♆', color:'#8a5a33', name:{en:'Lancer',zh:'枪兵'}, hero:{en:'Tomas of the Ford',zh:'渡口托马斯'},
    hp:40, atk:12, def:5, spd:6, mov:4, rng:2, hit:0.87, crit:0.10,
    desc:{en:'Reach fighter. Strikes from two tiles away and punishes anything that closes in.',zh:'长柄战士。两格外出手，惩罚一切敢于贴身的敌人。'},
    passive:{en:'First enemy to move adjacent each turn takes a free strike.',zh:'每回合第一个移动到相邻格的敌人挨一记免费攻击。'},
    skills:[
      skill('pierce','♆','Piercing Thrust','穿刺突击',2,2,'line','damage',1.05,{desc:{en:'105% damage through 2 tiles in a line.',zh:'直线穿透 2 格，105% 伤害。'}}),
      skill('sweep','◎','Sweeping Arc','横扫',3,0,'fan','damage',0.9,{desc:{en:'90% damage in a frontal fan.',zh:'前方扇形 90% 伤害。'}}),
      skill('brace','🛡','Brace','架枪防御',2,0,'self','buff',0,{status:'shield',statusTurns:2,shieldAmt:14,desc:{en:'Gain 14 shield for 2 turns.',zh:'获得 14 点护盾，持续 2 回合。'}}),
      skill('skewer','✦','Skewer','串刺',4,2,'single','damage',1.5,{desc:{en:'150% damage at reach 2.',zh:'2 格距离 150% 伤害。'}}),
    ]},
  { id:'alchemist', icon:'⚗', color:'#5d8a3c', name:{en:'Alchemist',zh:'炼金术士'}, hero:{en:'Pell the Unburnt',zh:'不燃者佩尔'},
    hp:33, atk:11, def:3, spd:6, mov:4, rng:3, hit:0.85, crit:0.10,
    desc:{en:'Throws bottled weather and fields a clockwork golem that never complains.',zh:'投掷瓶装天气，还带着一台从不抱怨的发条傀儡。'},
    passive:{en:'Potions splash: attacks also splash 30% to neighbours.',zh:'药剂溅射：攻击对相邻敌人溅射 30%。'},
    skills:[
      skill('acid','⚗','Acid Flask','酸液瓶',2,3,'circle','damage',0.85,{radius:1,status:'poison',statusTurns:2,desc:{en:'85% damage in a small circle; poisons.',zh:'小范围圆形 85% 伤害；中毒。'}}),
      skill('frostbomb','❄','Frost Bomb','冰冻炸弹',3,3,'circle','damage',0.7,{radius:1,status:'freeze',statusTurns:1,desc:{en:'70% damage and freezes a small circle.',zh:'小范围 70% 伤害并冰冻。'}}),
      skill('tonic','✚','Battle Tonic','战斗药剂',2,3,'ally','heal',8,{status:'haste',statusTurns:2,desc:{en:'Heal an ally 8 and grant haste.',zh:'治疗友军 8 点并给予加速。'}}),
      skill('golem','♟','Summon Golem','召唤傀儡',5,2,'summon','summon',0,{desc:{en:'Deploy a clockwork golem (34 HP) beside you.',zh:'在身旁部署一台发条傀儡（34 点生命）。'}}),
    ]},
];
const CLASS_BY_ID = {}; CLASSES.forEach(c => CLASS_BY_ID[c.id] = c);

/* ================= enemies ================= */
const ENEMIES = [
  { id:'goblin', icon:'♟', color:'#6b7d3a', name:{en:'Goblin Skulker',zh:'哥布林潜行者'}, hp:20, atk:8, def:1, spd:8, mov:5, rng:1, hit:0.82, crit:0.12, xp:14, gold:6,
    desc:{en:'Quick, cowardly, and fond of stabbing the wounded.',zh:'敏捷怯懦，专爱补刀伤员。'} },
  { id:'skeleton', icon:'☠', color:'#9a958c', name:{en:'Skeleton Soldier',zh:'骷髅兵'}, hp:24, atk:9, def:3, spd:5, mov:4, rng:1, hit:0.84, crit:0.05, xp:16, gold:5, undead:true,
    desc:{en:'It does not tire, fear, or remember being alive.',zh:'不知疲倦，不知恐惧，也不记得活着的感觉。'} },
  { id:'skelarcher', icon:'➶', color:'#8a8578', name:{en:'Skeleton Archer',zh:'骷髅弓手'}, hp:18, atk:9, def:1, spd:5, mov:4, rng:3, hit:0.82, crit:0.10, xp:16, gold:7, undead:true,
    desc:{en:'Dead eyes, steady aim.',zh:'死者的眼睛，稳定的准头。'} },
  { id:'orc', icon:'♜', color:'#7d4a2d', name:{en:'Orc Berserker',zh:'兽人狂战士'}, hp:38, atk:13, def:3, spd:6, mov:4, rng:1, hit:0.84, crit:0.15, xp:24, gold:11,
    desc:{en:'Gets angrier — and stronger — as it bleeds.',zh:'越流血越愤怒，也越强。'} },
  { id:'cultist', icon:'☾', color:'#5a3d7d', name:{en:'Shadow Cultist',zh:'暗影法师'}, hp:22, atk:13, def:2, spd:6, mov:4, rng:3, hit:0.83, crit:0.10, xp:24, gold:13,
    desc:{en:'Whispers to things under the ash; sometimes they answer.',zh:'向灰烬下的东西低语；有时它们会回应。'} },
  { id:'gargoyle', icon:'♝', color:'#6e6a72', name:{en:'Gargoyle',zh:'石像鬼'}, hp:34, atk:12, def:6, spd:7, mov:5, rng:1, hit:0.85, crit:0.08, xp:28, gold:14, flying:true,
    desc:{en:'Stone wings ignore rivers, walls and common sense.',zh:'石翼无视河流、城墙与常识。'} },
  { id:'wolfrider', icon:'♞', color:'#5d6b4a', name:{en:'Wolf Rider',zh:'狼骑兵'}, hp:28, atk:11, def:3, spd:9, mov:6, rng:1, hit:0.86, crit:0.14, xp:24, gold:12,
    desc:{en:'Runs down stragglers and healers alike.',zh:'追猎落单者与治疗者。'} },
  { id:'ballista', icon:'✛', color:'#7a5d38', name:{en:'War Ballista',zh:'弩炮'}, hp:26, atk:15, def:2, spd:3, mov:2, rng:5, hit:0.78, crit:0.10, xp:30, gold:16,
    desc:{en:'Slow to move, slower to forgive. Range five.',zh:'移动缓慢，报复更慢。射程五格。'} },
  { id:'necromancer', icon:'♰', color:'#4a2d5e', name:{en:'Necromancer',zh:'死灵法师'}, hp:26, atk:12, def:3, spd:6, mov:4, rng:3, hit:0.84, crit:0.08, xp:34, gold:20, summoner:true,
    desc:{en:'Raises a skeleton every few turns. Kill it first.',zh:'每隔几回合召唤一具骷髅。先杀它。'} },
  { id:'troll', icon:'♟', color:'#4a6b4a', name:{en:'Ember Troll',zh:'余烬巨魔'}, hp:58, atk:14, def:4, spd:4, mov:3, rng:1, hit:0.82, crit:0.08, xp:38, gold:22, regen:5,
    desc:{en:'Regenerates 5 HP a turn. Fire stops the mending.',zh:'每回合再生 5 点。火焰能阻止愈合。'} },
  { id:'frostwraith', icon:'❄', color:'#7da8b8', name:{en:'Frost Wraith',zh:'冰霜怨灵'}, hp:26, atk:12, def:2, spd:7, mov:5, rng:2, hit:0.85, crit:0.10, xp:30, gold:17, undead:true,
    desc:{en:'Its touch freezes boots to the snow.',zh:'它的触碰能把靴子冻在雪里。'} },
  { id:'pyrofiend', icon:'🔥', color:'#a83c14', name:{en:'Pyrofiend',zh:'炎魔仆从'}, hp:30, atk:14, def:3, spd:6, mov:4, rng:2, hit:0.84, crit:0.12, xp:32, gold:19,
    desc:{en:'Born in the caldera forges; sets the field alight.',zh:'生于火山口锻炉；点燃整片战场。'} },
  { id:'darkknight', icon:'♞', color:'#3a3a44', name:{en:'Dark Knight',zh:'暗黑骑士'}, hp:48, atk:15, def:7, spd:6, mov:4, rng:1, hit:0.88, crit:0.12, xp:44, gold:28,
    desc:{en:'A fallen order\'s last oath, kept in black steel.',zh:'堕落骑士团最后的誓言，封存在黑钢之中。'} },
  { id:'shaman', icon:'⚗', color:'#6b5a2d', name:{en:'Hex Shaman',zh:'巫毒萨满'}, hp:24, atk:10, def:2, spd:6, mov:4, rng:3, hit:0.84, crit:0.06, xp:28, gold:18, healer:true,
    desc:{en:'Mends its allies and hexes yours.',zh:'治疗盟友，诅咒你的队伍。'} },
  /* bosses */
  { id:'boss_gorefang', icon:'♜', color:'#8a2d1d', boss:true, name:{en:'Gorefang, Warlord of the Ford',zh:'血牙·渡口督军'}, hp:110, atk:16, def:5, spd:6, mov:4, rng:1, hit:0.88, crit:0.15, xp:120, gold:90,
    desc:{en:'Chapter boss. Below half health he enrages: +4 attack, +1 movement.',zh:'章节首领。生命过半后狂怒：攻击 +4，移动 +1。'} },
  { id:'boss_mother', icon:'☾', color:'#4a2d6e', boss:true, name:{en:'The Hollow Mother',zh:'空洞之母'}, hp:130, atk:17, def:4, spd:7, mov:4, rng:3, hit:0.87, crit:0.12, xp:160, gold:120, summoner:true,
    desc:{en:'Chapter boss. Summons skeletons and fears your front line.',zh:'章节首领。召唤骷髅并恐惧你的前排。'} },
  { id:'boss_warden', icon:'❄', color:'#3d6b7d', boss:true, name:{en:'Warden of the White Pass',zh:'白隘守望者'}, hp:150, atk:18, def:7, spd:6, mov:4, rng:2, hit:0.88, crit:0.12, xp:200, gold:150,
    desc:{en:'Chapter boss. Freezing aura slows adjacent heroes.',zh:'章节首领。冰冻光环减速相邻英雄。'} },
  { id:'boss_emberking', icon:'♔', color:'#b03a14', boss:true, name:{en:'The Ember King',zh:'余烬之王'}, hp:190, atk:20, def:8, spd:7, mov:4, rng:2, hit:0.90, crit:0.15, xp:300, gold:260,
    desc:{en:'Final boss. Three phases: ember rain, summoned guard, burning crown.',zh:'最终首领。三阶段：余烬之雨、召唤卫队、燃烧王冠。'} },
];
const ENEMY_BY_ID = {}; ENEMIES.forEach(e => ENEMY_BY_ID[e.id] = e);

/* ================= equipment (24) ================= */
const EQUIPMENT = [
  { id:'w1', slot:'weapon', icon:'⚔', rarity:'common', name:{en:'Militia Sword',zh:'民兵长剑'}, mods:{atk:2} },
  { id:'w2', slot:'weapon', icon:'🗡', rarity:'common', name:{en:'Hunting Dagger',zh:'猎手匕首'}, mods:{atk:1,crit:0.05} },
  { id:'w3', slot:'weapon', icon:'➶', rarity:'common', name:{en:'Yew Longbow',zh:'紫杉长弓'}, mods:{atk:2,hit:0.04} },
  { id:'w4', slot:'weapon', icon:'♆', rarity:'rare', name:{en:'Ford Pike',zh:'渡口长枪'}, mods:{atk:3} },
  { id:'w5', slot:'weapon', icon:'⚔', rarity:'rare', name:{en:'Emberbrand Blade',zh:'余烬之刃'}, mods:{atk:4,crit:0.05} },
  { id:'w6', slot:'weapon', icon:'✦', rarity:'rare', name:{en:'Ashwood Staff',zh:'灰木法杖'}, mods:{atk:4,hit:0.03} },
  { id:'w7', slot:'weapon', icon:'🔥', rarity:'epic', name:{en:'Caldera Heart Wand',zh:'火山口之心魔杖'}, mods:{atk:6,crit:0.06} },
  { id:'w8', slot:'weapon', icon:'♔', rarity:'epic', name:{en:'Kingsbane',zh:'弑王剑'}, mods:{atk:6,crit:0.10} },
  { id:'a1', slot:'armor', icon:'🛡', rarity:'common', name:{en:'Padded Gambeson',zh:'棉甲'}, mods:{def:1,hp:4} },
  { id:'a2', slot:'armor', icon:'♞', rarity:'common', name:{en:'Iron Hauberk',zh:'铁锁子甲'}, mods:{def:2} },
  { id:'a3', slot:'armor', icon:'◐', rarity:'rare', name:{en:'Shadowweave Cloak',zh:'影织斗篷'}, mods:{def:2,crit:0.04} },
  { id:'a4', slot:'armor', icon:'❄', rarity:'rare', name:{en:'Wraithfrost Plate',zh:'怨灵霜铠'}, mods:{def:3,hp:6} },
  { id:'a5', slot:'armor', icon:'☀', rarity:'epic', name:{en:'Dawnforged Aegis',zh:'黎明神盾铠'}, mods:{def:4,hp:10} },
  { id:'a6', slot:'armor', icon:'♟', rarity:'rare', name:{en:'Trollhide Vest',zh:'巨魔皮甲'}, mods:{def:2,hp:12} },
  { id:'a7', slot:'armor', icon:'⚗', rarity:'common', name:{en:'Alchemist Apron',zh:'炼金围裙'}, mods:{def:1,hp:6} },
  { id:'a8', slot:'armor', icon:'☾', rarity:'epic', name:{en:'Hollow Mother Shroud',zh:'空洞之母裹尸布'}, mods:{def:3,hit:0.05} },
  { id:'t1', slot:'trinket', icon:'◎', rarity:'common', name:{en:'Hawk Eye Charm',zh:'鹰眼护符'}, mods:{hit:0.06} },
  { id:'t2', slot:'trinket', icon:'➤', rarity:'common', name:{en:'Swift Boots',zh:'疾行之靴'}, mods:{mov:1} },
  { id:'t3', slot:'trinket', icon:'✚', rarity:'rare', name:{en:'Mendstone',zh:'疗伤石'}, mods:{hp:10} },
  { id:'t4', slot:'trinket', icon:'✦', rarity:'rare', name:{en:'Crit Sigil',zh:'暴击印记'}, mods:{crit:0.08} },
  { id:'t5', slot:'trinket', icon:'♔', rarity:'epic', name:{en:'Ember Crown Shard',zh:'余烬王冠碎片'}, mods:{atk:3,def:2,hp:8} },
  { id:'t6', slot:'trinket', icon:'☠', rarity:'rare', name:{en:'Venom Vial',zh:'毒液瓶'}, mods:{atk:2,crit:0.04} },
  { id:'t7', slot:'trinket', icon:'🛡', rarity:'rare', name:{en:'Bulwark Ring',zh:'壁垒之戒'}, mods:{def:2,hp:6} },
  { id:'t8', slot:'trinket', icon:'⚡', rarity:'epic', name:{en:'Stormheart Pendant',zh:'风暴之心吊坠'}, mods:{atk:3,hit:0.05,mov:1} },
];
const EQUIP_BY_ID = {}; EQUIPMENT.forEach(e => EQUIP_BY_ID[e.id] = e);
const RARITY_COLOR = { common:'#b8a583', rare:'#4a90d9', epic:'#c07fe0' };

/* ================= campaign: 4 chapters × 5 stages =================
   theme drives map generation; objective: rout | boss | hold | capture | escort */
const CHAPTERS = [
  { id:1, name:{en:'Chapter I — The Burning Ford',zh:'第一章 · 燃烧的渡口'}, theme:'plains',
    sub:{en:'Goblin warbands burn the river villages. Hold the ford.',zh:'哥布林战帮焚烧河畔村庄。守住渡口。'},
    palette:{sky:'#2a2013', ground:'#5d7040'} },
  { id:2, name:{en:'Chapter II — The Hollowwood',zh:'第二章 · 空洞之森'}, theme:'forest',
    sub:{en:'The dead walk under black pines. Something mothers them.',zh:'亡者在黑松下行走。有什么在孕育它们。'},
    palette:{sky:'#16211a', ground:'#33512e'} },
  { id:3, name:{en:'Chapter III — The White Pass',zh:'第三章 · 白色隘口'}, theme:'snow',
    sub:{en:'A frozen fortress guards the only road north.',zh:'冰封要塞扼守唯一北上之路。'},
    palette:{sky:'#1d2733', ground:'#b9c4c9'} },
  { id:4, name:{en:'Chapter IV — The Ember Throne',zh:'第四章 · 余烬王座'}, theme:'lava',
    sub:{en:'The caldera court awaits. End the Ember King.',zh:'火山口宫廷在等待。终结余烬之王。'},
    palette:{sky:'#2b140c', ground:'#5c3a26'} },
];
function stage(ch, n, en, zh, objective, weather, foes, extra) {
  return Object.assign({ id:'c' + ch + 's' + n, chapter:ch, num:n, name:{en,zh}, objective, weather,
    foes, seed: 1000 * ch + 137 * n }, extra || {});
}
const STAGES = [
  stage(1,1,'Ashes on the Road','路上的灰烬','rout','clear',['goblin','goblin','goblin','goblin','skelarcher'],{tutorial:true,brief:{en:'A goblin raiding party ambushes your column on the ford road.',zh:'一支哥布林劫掠队在渡口路上伏击了你的队伍。'}}),
  stage(1,2,'The Village Bell','村庄的钟','escort','clear',['goblin','goblin','orc','skelarcher','goblin','wolfrider'],{escort:{name:{en:'Mira the Bellkeeper',zh:'守钟人米拉'},icon:'♪',color:'#c9a13c',hp:30},brief:{en:'Escort Mira the Bellkeeper to the green exit gate on the east edge. If she falls, the village falls silent — and so do you.',zh:'护送守钟人米拉抵达东侧绿色出口。若她倒下，村庄将陷入寂静——你们也一样。'}}),
  stage(1,3,'Bridge of Spears','长矛之桥','rout','rain',['orc','orc','skelarcher','skelarcher','goblin','goblin','shaman'],{brief:{en:'Rain slicks the bridge. Break the warband holding it.',zh:'雨水打湿了桥面。击溃据守的战帮。'}}),
  stage(1,4,'Hold the Ford','守住渡口','hold','clear',['goblin','wolfrider','orc','wolfrider','goblin','skelarcher','orc'],{holdTurns:6,reinforce:3,brief:{en:'Survive 6 turns. Reinforcements arrive on turn 3.',zh:'坚守 6 回合。第 3 回合敌军增援抵达。'}}),
  stage(1,5,'Gorefang','血牙','boss','clear',['boss_gorefang','orc','orc','shaman','goblin','goblin'],{brief:{en:'Gorefang himself takes the field. Bring him down.',zh:'血牙亲自上阵。击倒他。'}}),
  stage(2,1,'Under Black Pines','黑松之下','rout','fog',['skeleton','skeleton','skelarcher','cultist','skeleton'],{brief:{en:'Fog swallows the pines. The dead do not need to see you.',zh:'雾气吞没松林。亡者不需要看见你。'}}),
  stage(2,2,'The Sunken Shrine','沉没神龛','capture','fog',['skeleton','cultist','cultist','gargoyle','skelarcher','skeleton'],{brief:{en:'Claim the shrine and hold it against the hollow choir.',zh:'占领神龛，抵御空洞合唱团。'}}),
  stage(2,3,'Swamp of Bells','钟沼','escort','rain',['troll','cultist','skeleton','skeleton','shaman','wolfrider'],{escort:{name:{en:'Brother Anselm',zh:'安瑟伦修士'},icon:'✚',color:'#b8a13c',hp:34},brief:{en:'Bells ring under the swamp water. Escort Brother Anselm — the only one who can read the drowned liturgy — to the east exit.',zh:'沼泽水下有钟声。护送唯一能读懂溺亡礼文的安瑟伦修士抵达东侧出口。'}}),
  stage(2,4,'The Necromancer','死灵法师','boss','fog',['necromancer','skeleton','skeleton','skelarcher','cultist','gargoyle'],{brief:{en:'Cut the puppet strings: slay the necromancer.',zh:'斩断提线：杀死死灵法师。'}}),
  stage(2,5,'The Hollow Mother','空洞之母','boss','fog',['boss_mother','skeleton','skeleton','cultist','cultist','skelarcher'],{brief:{en:'She mothers the dead. Unmake her.',zh:'她孕育亡者。毁灭她。'}}),
  stage(3,1,'First Snow','初雪','rout','snow',['wolfrider','wolfrider','frostwraith','skelarcher','orc'],{brief:{en:'Snow slows every step but the wolves\'.',zh:'积雪拖慢每一步，除了狼。'}}),
  stage(3,2,'The Frozen Lake','冰封之湖','escort','snow',['frostwraith','frostwraith','ballista','skeleton','skeleton','shaman'],{escort:{name:{en:'Sledmaster Yuna',zh:'雪橇主尤娜'},icon:'➤',color:'#7da8b8',hp:36},brief:{en:'Escort Sledmaster Yuna and her supply sled across the ice to the east exit, under ballista fire.',zh:'在弩炮火力下，护送雪橇主尤娜与她的补给雪橇穿过冰湖，抵达东侧出口。'}}),
  stage(3,3,'Walls of the Pass','隘口之墙','capture','clear',['darkknight','ballista','skelarcher','skelarcher','orc','orc'],{brief:{en:'Take the gatehouse and hold the wall.',zh:'夺取门楼，守住城墙。'}}),
  stage(3,4,'Night of the Wraiths','怨灵之夜','hold','fog',['frostwraith','frostwraith','frostwraith','necromancer','skeleton','skeleton'],{holdTurns:6,reinforce:4,brief:{en:'Survive the night: 6 turns.',zh:'熬过这一夜：6 回合。'}}),
  stage(3,5,'Warden of the White Pass','白隘守望者','boss','snow',['boss_warden','darkknight','frostwraith','ballista','shaman'],{brief:{en:'The Warden has held this pass for a hundred winters.',zh:'守望者已在此守了一百个冬天。'}}),
  stage(4,1,'Ashfall','灰烬雨','rout','clear',['pyrofiend','pyrofiend','cultist','gargoyle','darkknight'],{brief:{en:'Ash falls like grey snow over the caldera road.',zh:'灰烬如灰雪般落在火山口路上。'}}),
  stage(4,2,'The Forge Guard','锻炉卫队','escort','clear',['darkknight','darkknight','pyrofiend','ballista','shaman','troll'],{escort:{name:{en:'Smith-Queen Vara',zh:'锻造女王瓦拉'},icon:'♟',color:'#e06a2c',hp:40},brief:{en:'Escort Smith-Queen Vara — she alone can unmake the Ember Crown — through the forge guard to the east exit.',zh:'护送唯一能拆解余烬王冠的锻造女王瓦拉，穿过锻炉卫队抵达东侧出口。'}}),
  stage(4,3,'Rivers of Fire','火焰之河','capture','clear',['pyrofiend','gargoyle','gargoyle','cultist','cultist','darkknight'],{brief:{en:'Seize the obsidian shrine across the lava.',zh:'夺取熔岩对岸的黑曜石神龛。'}}),
  stage(4,4,'The Last Muster','最后集结','hold','clear',['darkknight','troll','pyrofiend','necromancer','gargoyle','ballista'],{holdTurns:6,reinforce:3,brief:{en:'Hold the courtyard. The King is watching.',zh:'守住庭院。国王在看着。'}}),
  stage(4,5,'The Ember King','余烬之王','boss','clear',['boss_emberking','darkknight','pyrofiend','cultist','shaman'],{brief:{en:'End the reign of ash.',zh:'终结灰烬的统治。'}}),
];
const STAGE_BY_ID = {}; STAGES.forEach(s => STAGE_BY_ID[s.id] = s);

const WEATHER = {
  clear:{ icon:'☀', name:{en:'Clear',zh:'晴'}, hitMod:0 },
  rain: { icon:'☂', name:{en:'Rain',zh:'雨'}, hitMod:-0.08 },
  fog:  { icon:'≋', name:{en:'Fog',zh:'雾'}, hitMod:-0.12 },
  snow: { icon:'❄', name:{en:'Snow',zh:'雪'}, hitMod:-0.06 },
};

/* ================= promotions / specialisations =================
   At level 3 a hero may promote once, choosing one of two branches for
   their class: permanent stat mods, a fifth signature skill, and a new
   title shown on the deploy screen, codex and battle card.            */
const PROMOTE_LEVEL = 3;
const PROMOTIONS = {
  knight: [
    { id:'paladin', icon:'☀', name:{en:'Dawn Paladin',zh:'黎明圣骑士'}, mods:{hp:10,def:2,atk:1},
      desc:{en:'A shield that also heals: radiant, immovable, kind.',zh:'既是盾也是光：辉煌、不可撼动、仁慈。'},
      skill:skill('dawnnova','☀','Dawn Nova','黎明新星',4,0,'circle','heal',14,{radius:1,desc:{en:'Heal self and adjacent allies for 14.',zh:'治疗自己与相邻友军 14 点。'}}) },
    { id:'juggernaut', icon:'♜', name:{en:'Iron Juggernaut',zh:'钢铁碾压者'}, mods:{hp:16,def:3,mov:-0,atk:2},
      desc:{en:'Trades grace for mass. The line does not bend; it breaks the other way.',zh:'以优雅换质量。防线不弯曲——它向另一边碾碎。'},
      skill:skill('earthshatter','♜','Earthshatter','裂地重击',4,0,'circle','damage',1.1,{radius:1,status:'stun',statusTurns:1,desc:{en:'110% damage to adjacent enemies and stuns them.',zh:'对相邻敌人造成 110% 伤害并眩晕。'}}) },
  ],
  sword: [
    { id:'duelist', icon:'⚔', name:{en:'Ember Duelist',zh:'余烬决斗家'}, mods:{atk:3,crit:0.08,hit:0.04},
      desc:{en:'One opponent, one heartbeat, one cut.',zh:'一个对手，一次心跳，一剑。'},
      skill:skill('heartseeker','✦','Heartseeker','穿心剑',4,1,'single','damage',1.7,{hitBonus:0.15,desc:{en:'170% damage with +15% hit chance.',zh:'170% 伤害，命中 +15%。'}}) },
    { id:'warden_blade', icon:'◎', name:{en:'Whirlwind Warden',zh:'旋风守望者'}, mods:{hp:10,def:2,mov:1},
      desc:{en:'A moving wall of steel that holds any doorway.',zh:'一堵移动的钢铁之墙，守住任何门户。'},
      skill:skill('bladestorm','◎','Bladestorm','剑刃风暴',4,0,'circle','damage',1.15,{radius:1,status:'bleed',statusTurns:2,desc:{en:'115% damage to adjacent enemies; causes bleeding.',zh:'对相邻敌人造成 115% 伤害并造成流血。'}}) },
  ],
  archer: [
    { id:'sharpshooter', icon:'◎', name:{en:'Sharpshooter',zh:'神射手'}, mods:{atk:3,hit:0.06,crit:0.06},
      desc:{en:'Counts breaths between heartbeats at two hundred paces.',zh:'在两百步外数着心跳之间的呼吸。'},
      skill:skill('piercingarrow','➶','Piercing Arrow','贯穿箭',3,5,'single','damage',1.45,{hitBonus:0.2,desc:{en:'145% damage at range 5 with +20% hit chance.',zh:'射程 5，145% 伤害，命中 +20%。'}}) },
    { id:'trapper', icon:'⚓', name:{en:'Thorn Trapper',zh:'荆棘猎手'}, mods:{hp:8,mov:1,def:1},
      desc:{en:'The forest itself fights beside her.',zh:'森林本身与她并肩作战。'},
      skill:skill('thornsnare','⚓','Thorn Snare','荆棘陷阱',3,3,'circle','damage',0.7,{radius:1,status:'freeze',statusTurns:1,desc:{en:'70% damage in a small circle and roots enemies.',zh:'小范围 70% 伤害并定身敌人。'}}) },
  ],
  mage: [
    { id:'archmage', icon:'☄', name:{en:'Ember Archmage',zh:'余烬大法师'}, mods:{atk:4,hp:6},
      desc:{en:'The caldera answers when she raises her hand.',zh:'她抬手时，火山口便会回应。'},
      skill:skill('cataclysm','☄','Cataclysm','天崩',5,4,'circle','damage',1.35,{radius:2,status:'burn',statusTurns:2,desc:{en:'135% fire damage over a wide circle; burns.',zh:'大范围 135% 火焰伤害并燃烧。'}}) },
    { id:'frostsage', icon:'❄', name:{en:'Frost Sage',zh:'寒霜贤者'}, mods:{atk:2,def:2,hp:10,hit:0.05},
      desc:{en:'Winter, studied and weaponised.',zh:'被研究透彻并武器化的冬天。'},
      skill:skill('glacialprison','❄','Glacial Prison','冰川囚笼',4,3,'circle','damage',0.95,{radius:1,status:'freeze',statusTurns:1,desc:{en:'95% damage in a small circle and freezes.',zh:'小范围 95% 伤害并冰冻。'}}) },
  ],
  cleric: [
    { id:'saint', icon:'✚', name:{en:'Living Saint',zh:'在世圣者'}, mods:{hp:12,def:2,atk:1},
      desc:{en:'Death has started asking her permission.',zh:'死亡已经开始征求她的许可。'},
      skill:skill('miracle','☀','Miracle','神迹',5,0,'circle','heal',22,{radius:2,desc:{en:'Heal all allies within 2 tiles for 22.',zh:'治疗 2 格内所有友军 22 点。'}}) },
    { id:'inquisitor', icon:'⚡', name:{en:'Ash Inquisitor',zh:'灰烬审判官'}, mods:{atk:4,hp:6,crit:0.05},
      desc:{en:'Mercy for the living. None for what crawls back.',zh:'对生者仁慈。对爬回来的东西，毫不留情。'},
      skill:skill('judgement','⚡','Judgement','审判',4,3,'circle','damage',1.2,{radius:1,desc:{en:'120% holy damage in a small circle.',zh:'小范围 120% 神圣伤害。'}}) },
  ],
  rogue: [
    { id:'assassin', icon:'🗡', name:{en:'Veil Assassin',zh:'面纱刺客'}, mods:{atk:3,crit:0.10,mov:1},
      desc:{en:'You will not see the second knife either.',zh:'第二把刀你也看不见。'},
      skill:skill('deathmark','☠','Death Mark','死亡标记',4,1,'single','damage',1.55,{status:'marked',statusTurns:3,desc:{en:'155% damage and marks the target (+25% damage taken).',zh:'155% 伤害并标记目标（受到伤害 +25%）。'}}) },
    { id:'scout', icon:'➤', name:{en:'Ghost Scout',zh:'幽灵斥候'}, mods:{hp:10,mov:1,hit:0.05,def:1},
      desc:{en:'Maps the battlefield by walking through it unseen.',zh:'以无人察觉的方式走遍战场来绘制地图。'},
      skill:skill('smokebomb','◐','Smoke Bomb','烟雾弹',3,0,'circle','buff',0,{radius:1,status:'stealth',statusTurns:2,desc:{en:'Self and adjacent allies enter stealth for 2 turns.',zh:'自己与相邻友军进入隐身 2 回合。'}}) },
  ],
  spear: [
    { id:'dragoon', icon:'➤', name:{en:'Ember Dragoon',zh:'余烬龙骑兵'}, mods:{atk:3,mov:1,hp:8},
      desc:{en:'Arrives like weather: suddenly, from above.',zh:'如天气般降临：突然地，从上方。'},
      skill:skill('skylance','♆','Sky Lance','天枪',4,2,'single','damage',1.6,{desc:{en:'160% damage at reach 2.',zh:'2 格距离 160% 伤害。'}}) },
    { id:'phalanx', icon:'🛡', name:{en:'Phalanx Captain',zh:'方阵队长'}, mods:{hp:14,def:3},
      desc:{en:'One spear is a weapon. A held line is a wall.',zh:'一支枪是武器。一条守住的阵线是城墙。'},
      skill:skill('shieldwall','🛡','Shield Wall','盾墙',4,0,'circle','buff',0,{radius:1,status:'shield',statusTurns:2,shieldAmt:16,desc:{en:'Shield self and adjacent allies for 16.',zh:'为自己与相邻友军提供 16 点护盾。'}}) },
  ],
  alchemist: [
    { id:'bombardier', icon:'🔥', name:{en:'Bombardier',zh:'轰炸手'}, mods:{atk:4,hp:6},
      desc:{en:'Every bottle is a small, angry sun.',zh:'每一只瓶子都是一颗愤怒的小太阳。'},
      skill:skill('hellfire','🔥','Hellfire Flask','地狱火瓶',4,3,'circle','damage',1.25,{radius:1,status:'burn',statusTurns:2,desc:{en:'125% damage in a small circle; burns.',zh:'小范围 125% 伤害并燃烧。'}}) },
    { id:'golemwright', icon:'♟', name:{en:'Golemwright',zh:'傀儡工匠'}, mods:{hp:12,def:2,atk:1},
      desc:{en:'Builds friends who never sleep and rarely break.',zh:'制造从不睡觉、很少损坏的朋友。'},
      skill:skill('overclock','⚗','Overclock Tonic','超频药剂',3,3,'ally','heal',14,{status:'haste',statusTurns:2,desc:{en:'Heal an ally 14 and grant haste.',zh:'治疗友军 14 点并给予加速。'}}) },
  ],
};
function promotionOf(classId, promoId) {
  return (PROMOTIONS[classId] || []).find(p => p.id === promoId) || null;
}

/* ================= enemy skills =================
   Every enemy type (and each boss) has a named active skill with a
   cooldown. The AI casts it when it scores well; the intent preview
   above each enemy shows what it plans to do next.                    */
function eskill(id, icon, en, zh, cd, range, shape, kind, power, extra) {
  return Object.assign({ id, icon, name:{en,zh}, cd, range, shape, kind, power }, extra || {});
}
const ENEMY_SKILLS = {
  goblin:      [eskill('gobstab','🗡','Cheap Shot','下三滥一刀',3,1,'single','damage',1.25,{status:'bleed',statusTurns:2,desc:{en:'125% damage and causes bleeding.',zh:'125% 伤害并造成流血。'}})],
  skeleton:    [eskill('bonerattle','☠','Bone Rattle','骨骼咯咯作响',4,0,'self','buff',0,{status:'shield',statusTurns:2,shieldAmt:10,desc:{en:'Gain 10 shield.',zh:'获得 10 点护盾。'}})],
  skelarcher:  [eskill('gravevolley','➶','Grave Volley','墓地齐射',3,3,'circle','damage',0.75,{radius:1,desc:{en:'75% damage in a small circle.',zh:'小范围 75% 伤害。'}})],
  orc:         [eskill('orcrage','♜','Blood Rage','血怒',4,0,'self','buff',0,{status:'haste',statusTurns:2,selfShield:8,desc:{en:'Gain haste and 8 shield.',zh:'获得加速与 8 点护盾。'}})],
  cultist:     [eskill('dreadwhisper','☾','Dread Whisper','恐惧低语',3,3,'single','damage',1.0,{status:'fear',statusTurns:2,desc:{en:'100% damage and fears the target.',zh:'100% 伤害并使目标恐惧。'}})],
  gargoyle:    [eskill('stoneslam','♝','Stone Slam','石像重砸',3,1,'circle','damage',1.0,{radius:1,status:'stun',statusTurns:1,desc:{en:'100% damage to adjacent heroes; may stun.',zh:'对相邻英雄造成 100% 伤害并可能眩晕。'}})],
  wolfrider:   [eskill('hamstring','♞','Hamstring','挑断脚筋',3,1,'single','damage',1.1,{status:'freeze',statusTurns:1,desc:{en:'110% damage and roots the target.',zh:'110% 伤害并定身目标。'}})],
  ballista:    [eskill('piercingbolt','✛','Piercing Bolt','贯穿弩箭',4,5,'line','damage',1.35,{desc:{en:'135% damage in a line, range 5.',zh:'直线 135% 伤害，射程 5。'}})],
  necromancer: [eskill('soulharvest','♰','Soul Harvest','灵魂收割',3,3,'single','damage',1.1,{drain:0.6,desc:{en:'110% damage; drains 60% of it as healing.',zh:'110% 伤害；吸取 60% 转化为治疗。'}})],
  troll:       [eskill('trollsmash','♟','Troll Smash','巨魔重砸',3,1,'circle','damage',1.15,{radius:1,desc:{en:'115% damage to adjacent heroes.',zh:'对相邻英雄造成 115% 伤害。'}})],
  frostwraith: [eskill('gravechill','❄','Grave Chill','墓寒',3,2,'single','damage',0.95,{status:'freeze',statusTurns:1,desc:{en:'95% damage and freezes the target.',zh:'95% 伤害并冰冻目标。'}})],
  pyrofiend:   [eskill('immolate','🔥','Immolate','献祭之火',3,2,'circle','damage',1.0,{radius:1,status:'burn',statusTurns:2,desc:{en:'100% fire damage in a small circle; burns.',zh:'小范围 100% 火焰伤害并燃烧。'}})],
  darkknight:  [eskill('doomstrike','♞','Doom Strike','末日打击',3,1,'single','damage',1.4,{desc:{en:'140% damage.',zh:'140% 伤害。'}})],
  shaman:      [eskill('hexbolt','⚗','Hex Bolt','巫毒箭',3,3,'single','damage',0.85,{status:'poison',statusTurns:3,desc:{en:'85% damage and poisons the target.',zh:'85% 伤害并使目标中毒。'}}),
                eskill('bloodmend','✚','Blood Mend','血疗',3,3,'ally','heal',16,{desc:{en:'Heal an ally for 16.',zh:'治疗一名盟友 16 点。'}})],
  boss_gorefang:  [eskill('gorecharge','♜','Gore Charge','血牙冲锋',3,3,'line','damage',1.4,{status:'bleed',statusTurns:2,desc:{en:'140% damage in a line; causes bleeding.',zh:'直线 140% 伤害并造成流血。'}})],
  boss_mother:    [eskill('hollowscream','☾','Hollow Scream','空洞尖啸',4,3,'circle','damage',0.9,{radius:1,status:'fear',statusTurns:2,desc:{en:'90% damage in a small circle; fears heroes.',zh:'小范围 90% 伤害并使英雄恐惧。'}})],
  boss_warden:    [eskill('wintergrasp','❄','Winter Grasp','寒冬之握',3,2,'circle','damage',1.0,{radius:1,status:'freeze',statusTurns:1,desc:{en:'100% damage in a small circle; freezes heroes.',zh:'小范围 100% 伤害并冰冻英雄。'}})],
  boss_emberking: [eskill('emberfall','♔','Emberfall','余烬坠落',4,4,'circle','damage',1.25,{radius:1,status:'burn',statusTurns:2,desc:{en:'125% fire damage in a small circle; burns.',zh:'小范围 125% 火焰伤害并燃烧。'}})],
};

/* ================= shop =================
   Gold comes from victories, chests, endless waves and arena prizes.
   The shop sells battle consumables, equipment, and training.        */
const SHOP_ITEMS = [
  { id:'potion', icon:'✚', price:30, name:{en:'Healing Draught',zh:'治疗药水'},
    desc:{en:'In battle: restore 20 HP to the selected hero (uses its action).',zh:'战斗中：为选中英雄恢复 20 点生命（消耗其行动）。'} },
  { id:'elixir', icon:'✧', price:45, name:{en:'Cleansing Elixir',zh:'净化灵药'},
    desc:{en:'In battle: remove all debuffs from the selected hero and grant 12 shield.',zh:'战斗中：移除选中英雄全部负面状态并给予 12 点护盾。'} },
  { id:'bomb', icon:'💥', price:55, name:{en:'Ember Bomb',zh:'余烬炸弹'},
    desc:{en:'In battle: 16 damage to enemies around the selected hero.',zh:'战斗中：对选中英雄周围的敌人造成 16 点伤害。'} },
  { id:'tonic_item', icon:'➤', price:35, name:{en:'Swift Tonic',zh:'疾行药剂'},
    desc:{en:'In battle: the selected hero gains haste (+2 movement) and may move again.',zh:'战斗中：选中英雄获得加速（移动 +2）并可再次移动。'} },
];
const SHOP_ITEM_BY_ID = {}; SHOP_ITEMS.forEach(i => SHOP_ITEM_BY_ID[i.id] = i);
const EQUIP_PRICE = { common:80, rare:160, epic:300 };
const TRAINING_PRICE = 50, TRAINING_XP = 30;

/* ================= achievements (21) ================= */
const ACHIEVEMENTS = [
  { id:'first_win', icon:'🏆', name:{en:'First Victory',zh:'首胜'}, desc:{en:'Win any battle.',zh:'赢得任意一场战斗。'} },
  { id:'campaign_1', icon:'♜', name:{en:'Ford Held',zh:'渡口已守'}, desc:{en:'Clear Chapter I.',zh:'通关第一章。'} },
  { id:'campaign_2', icon:'☾', name:{en:'Silence in the Pines',zh:'松林寂静'}, desc:{en:'Clear Chapter II.',zh:'通关第二章。'} },
  { id:'campaign_3', icon:'❄', name:{en:'Pass Opened',zh:'隘口已开'}, desc:{en:'Clear Chapter III.',zh:'通关第三章。'} },
  { id:'campaign_all', icon:'♔', name:{en:'Ashes to Ashes',zh:'尘归尘'}, desc:{en:'Defeat the Ember King.',zh:'击败余烬之王。'} },
  { id:'flawless', icon:'✧', name:{en:'Flawless',zh:'无伤通关'}, desc:{en:'Win a battle with no hero falling.',zh:'无英雄倒下赢得一场战斗。'} },
  { id:'backstab_kill', icon:'🗡', name:{en:'From Behind',zh:'背后一刀'}, desc:{en:'Kill an enemy with a backstab.',zh:'用背刺击杀一名敌人。'} },
  { id:'capture', icon:'⚑', name:{en:'Banner Raised',zh:'旗帜升起'}, desc:{en:'Win a capture objective.',zh:'赢得一场占领目标战斗。'} },
  { id:'boss_slayer', icon:'♞', name:{en:'Boss Slayer',zh:'首领杀手'}, desc:{en:'Defeat any boss.',zh:'击败任意首领。'} },
  { id:'kills_50', icon:'⚔', name:{en:'Veteran Squad',zh:'老练小队'}, desc:{en:'Defeat 50 enemies in total.',zh:'累计击败 50 名敌人。'} },
  { id:'kills_150', icon:'🔥', name:{en:'Ember Legion',zh:'余烬军团'}, desc:{en:'Defeat 150 enemies in total.',zh:'累计击败 150 名敌人。'} },
  { id:'endless_5', icon:'∞', name:{en:'Hold the Line',zh:'坚守阵线'}, desc:{en:'Survive 5 endless waves.',zh:'在无尽防守中坚持 5 波。'} },
  { id:'endless_10', icon:'∞', name:{en:'Unbroken',zh:'不屈'}, desc:{en:'Survive 10 endless waves.',zh:'在无尽防守中坚持 10 波。'} },
  { id:'arena_3', icon:'◎', name:{en:'Arena Favourite',zh:'竞技场宠儿'}, desc:{en:'Win 3 arena bouts.',zh:'赢得 3 场竞技场对决。'} },
  { id:'daily', icon:'☀', name:{en:'Daily Duty',zh:'每日职责'}, desc:{en:'Complete a daily challenge.',zh:'完成一次每日挑战。'} },
  { id:'level_5', icon:'✦', name:{en:'Seasoned',zh:'身经百战'}, desc:{en:'Raise a hero to level 5.',zh:'将一名英雄升至 5 级。'} },
  { id:'crit_10', icon:'💥', name:{en:'Critical Mass',zh:'暴击如潮'}, desc:{en:'Land 10 critical hits.',zh:'打出 10 次暴击。'} },
  { id:'rich', icon:'◉', name:{en:'War Chest',zh:'军饷充足'}, desc:{en:'Hold 500 gold at once.',zh:'同时持有 500 金币。'} },
  { id:'escort_win', icon:'♪', name:{en:'Safe Passage',zh:'平安护送'}, desc:{en:'Win an escort objective.',zh:'赢得一场护送目标战斗。'} },
  { id:'promoted', icon:'★', name:{en:'New Title',zh:'新头衔'}, desc:{en:'Promote a hero to a specialisation.',zh:'将一名英雄转职为专精分支。'} },
  { id:'shopper', icon:'◉', name:{en:'Quartermaster',zh:'军需官'}, desc:{en:'Buy 5 things from the shop.',zh:'在商店购买 5 件物品。'} },
];

/* ================= level-up choices ================= */
const LEVELUP_POOL = [
  { id:'hp', icon:'♥', name:{en:'+10 Max HP',zh:'生命上限 +10'}, desc:{en:'Tougher in every fight.',zh:'在每场战斗中更坚韧。'}, apply:{hp:10} },
  { id:'atk', icon:'⚔', name:{en:'+2 Attack',zh:'攻击 +2'}, desc:{en:'Every strike lands harder.',zh:'每一次攻击都更重。'}, apply:{atk:2} },
  { id:'def', icon:'🛡', name:{en:'+1 Defence',zh:'防御 +1'}, desc:{en:'Blows glance off.',zh:'攻击更容易被卸开。'}, apply:{def:1} },
  { id:'mov', icon:'➤', name:{en:'+1 Movement',zh:'移动力 +1'}, desc:{en:'Reach the fight sooner.',zh:'更快抵达战场。'}, apply:{mov:1} },
  { id:'crit', icon:'✦', name:{en:'+6% Crit',zh:'暴击 +6%'}, desc:{en:'Find the weak seam.',zh:'找到弱点的缝隙。'}, apply:{crit:0.06} },
  { id:'hit', icon:'◎', name:{en:'+5% Hit',zh:'命中 +5%'}, desc:{en:'Steadier hands.',zh:'更稳的双手。'}, apply:{hit:0.05} },
];

/* ================= i18n ================= */
const STR = {
  en: {
    title:'EMBERFALL TACTICS', tagline:'Command six heroes. Read the terrain. End the reign of ash.',
    continue:'▶ Continue Campaign', campaign:'Campaign 战役', skirmish:'Skirmish 遭遇战', endless:'Endless Defense 无尽防守',
    daily:'Daily Challenge 每日挑战', arena:'Arena 竞技场', codex:'Codex 图鉴', achievements:'Achievements 成就',
    settings:'Settings 设置', help:'How to Play 教程', deploy:'Deploy Squad', startBattle:'⚔ Begin Battle',
    back:'← Back', endTurn:'End Turn ⏭', undo:'↩ Undo Move', wait:'Wait', attack:'Attack', skills:'Skills',
    playerPhase:'Your Phase', enemyPhase:'Enemy Phase', turn:'Turn', objective:'Objective',
    rout:'Defeat all enemies', boss:'Defeat the commander', hold:'Survive {n} turns', capture:'Hold the marked point for 3 turns',
    escort:'Escort {name} to the green exit gate — if they fall, you lose', shop:'Shop 商店', promote:'Promote', promotion:'Promotion',
    intent:'Intent', items:'Items', buy:'Buy', sell:'Sell', owned:'Owned', equipped:'Equipped', training:'Training',
    notEnoughGold:'Not enough gold', escortSafe:'reached the exit safely!',
    victory:'VICTORY', defeat:'DEFEAT', turnsUsed:'Turns', kills:'Kills', mvp:'MVP', goldEarned:'Gold', xpEarned:'XP',
    nextStage:'Next Stage ▶', replay:'Replay', toCampaign:'Campaign Map', toTitle:'Title Screen',
    selectHeroes:'Choose up to 6 heroes', selected:'selected', briefing:'Briefing', enemiesSeen:'Enemy Forces',
    terrainNotes:'Terrain', weather:'Weather', difficulty:'Difficulty', easy:'Easy', normal:'Normal', hard:'Hard',
    language:'Language', volume:'Volume', animSpeed:'Animation Speed', grid:'Grid Lines', dmgNumbers:'Damage Numbers',
    music:'Music', resetSave:'Reset Save', on:'On', off:'Off', level:'Lv', hp:'HP', atk:'ATK', def:'DEF',
    mov:'MOV', rng:'RNG', hit:'HIT', crit:'CRIT', spd:'SPD', move:'Move', ap:'AP', cooldown:'CD',
    forecast:'Combat Forecast', dmg:'Damage', hitChance:'Hit', critChance:'Crit', confirm:'Confirm', cancel:'Cancel',
    logStart:'The battle begins.', yourMove:'Select a hero (blue). Highlighted tiles are its movement range.',
    codexHeroes:'Heroes', codexEnemies:'Enemies', codexTerrain:'Terrain', codexGear:'Equipment',
    achUnlocked:'Achievement unlocked', gold:'Gold', wins:'Wins', bestWave:'Best Wave', stars:'Stars',
    chapterClear:'Chapter cleared!', levelUp:'Level Up!', chooseBoon:'Choose a boon for {name}',
    wave:'Wave', arenaWins:'Arena Wins', seedLabel:'Seed', chestLoot:'Chest opened',
    tutorial1:'Click a blue hero to select it. Blue tiles show where it can move.',
    tutorial2:'Click a highlighted tile to move. Red markers show enemies in attack range.',
    tutorial3:'Click a marked enemy to preview hit / damage, then confirm the attack.',
    tutorial4:'Use skills from the right panel. Press End Turn when everyone has acted.',
  },
  zh: {
    title:'余烬战棋', tagline:'指挥六名英雄。读懂地形。终结灰烬的统治。',
    continue:'▶ 继续战役', campaign:'战役 Campaign', skirmish:'遭遇战 Skirmish', endless:'无尽防守 Endless',
    daily:'每日挑战 Daily', arena:'竞技场 Arena', codex:'图鉴 Codex', achievements:'成就 Achievements',
    settings:'设置 Settings', help:'玩法教程 Help', deploy:'出战编成', startBattle:'⚔ 开始战斗',
    back:'← 返回', endTurn:'结束回合 ⏭', undo:'↩ 撤销移动', wait:'待机', attack:'攻击', skills:'技能',
    playerPhase:'我方阶段', enemyPhase:'敌方阶段', turn:'回合', objective:'目标',
    rout:'全歼敌军', boss:'击杀敌方指挥官', hold:'坚守 {n} 回合', capture:'占领标记据点 3 回合',
    escort:'护送{name}抵达绿色出口——若其倒下则败北', shop:'商店 Shop', promote:'转职', promotion:'转职专精',
    intent:'意图', items:'道具', buy:'购买', sell:'出售', owned:'已拥有', equipped:'已装备', training:'训练',
    notEnoughGold:'金币不足', escortSafe:'已安全抵达出口！',
    victory:'胜利', defeat:'败北', turnsUsed:'回合数', kills:'击杀', mvp:'最佳', goldEarned:'金币', xpEarned:'经验',
    nextStage:'下一关 ▶', replay:'重打本关', toCampaign:'战役地图', toTitle:'标题画面',
    selectHeroes:'选择最多 6 名英雄', selected:'已选', briefing:'战前简报', enemiesSeen:'敌军构成',
    terrainNotes:'地形说明', weather:'天气', difficulty:'难度', easy:'简单', normal:'普通', hard:'困难',
    language:'语言 Language', volume:'音量', animSpeed:'动画速度', grid:'网格线', dmgNumbers:'伤害数字',
    music:'背景音乐', resetSave:'重置存档', on:'开', off:'关', level:'等级', hp:'生命', atk:'攻击', def:'防御',
    mov:'移动', rng:'射程', hit:'命中', crit:'暴击', spd:'速度', move:'移动', ap:'行动点', cooldown:'冷却',
    forecast:'战斗预测', dmg:'伤害', hitChance:'命中率', critChance:'暴击率', confirm:'确认', cancel:'取消',
    logStart:'战斗开始。', yourMove:'选择一名英雄（蓝色）。高亮格是其移动范围。',
    codexHeroes:'英雄', codexEnemies:'敌人', codexTerrain:'地形', codexGear:'装备',
    achUnlocked:'成就解锁', gold:'金币', wins:'胜场', bestWave:'最高波次', stars:'星级',
    chapterClear:'章节通关！', levelUp:'升级！', chooseBoon:'为 {name} 选择一项强化',
    wave:'波次', arenaWins:'竞技场胜场', seedLabel:'种子', chestLoot:'打开宝箱',
    tutorial1:'点击蓝色英雄选中它。蓝色格子是可移动范围。',
    tutorial2:'点击高亮格移动。红色标记是攻击范围内的敌人。',
    tutorial3:'点击被标记的敌人预览命中/伤害，再确认攻击。',
    tutorial4:'在右侧面板使用技能。所有人行动后按「结束回合」。',
  },
};
