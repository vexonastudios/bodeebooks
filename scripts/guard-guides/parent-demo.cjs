/* eslint-disable @typescript-eslint/no-require-imports -- Synthetic Electron fixture. */
'use strict';
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');

module.exports = function parentDemo(cloud, recipe) {
  const base = require('./demo.cjs')(cloud);
  const {sample} = base;
  const {students, devices, activityDate:date} = sample;
  const child = students[0].id;
  const actions = [];
  const zone = sample.rules.schedule.timeZone;
  if (recipe.action === 'assign') devices[0].student_id = null;
  if (recipe.category === 'School schedules') sample.rules.schedule.enabled = recipe.action !== 'hours';
  const balances = students.map(({id,name}, index)=>({
    studentId:id,name,wallet:{balance:125+index*50,totalEarned:250+index*50,initialized:true,revision:1}
  }));
  const item = {id:randomUUID(),name:'Choose dessert',price:50,type:'privilege',active:true,daily_limit:1,description:'Choose dessert tonight.'};
  const purchase = {id:randomUUID(),revision:1,student_id:child,item,coins_spent:item.price,status:'pending',purchased_at:new Date().toISOString()};
  const store = {items:[item],redemptions:[purchase],balances,earnings:{
    timeZone:zone,automaticRewards:[],history:[],settings:{children:{},school:{coins:200,bonusEnabled:false,finishBy:'14:00',bonusCoins:100}}
  }};
  const chore = {id:randomUUID(),revision:1,studentId:child,available:true,date,status:'submitted',blocking:false,
    definition:{title:'Set the table',instructions:'Set out plates and silverware.',coins:20,missedCoins:0,days:[],
      targets:[],startTime:'08:00',startDate:date,approvalRequired:true,blockFrom:'start'}};
  const chores = {enabled:recipe.category==='Chores' && recipe.action!=='settings',revision:1,date,timeZone:zone,
    students,items:['approve','return'].includes(recipe.action)?[chore]:[],history:[],computers:[]};

  function saveChores(input) {
    const {operation} = input;
    actions.push(operation);
    assert.ok(input.requestId);
    assert.equal(operation,recipe.action);
    if (operation==='settings') {
      assert.equal(input.enabled,true);
      chores.enabled=true;
    } else if (operation==='create') {
      assert.deepEqual(input.studentIds,[child]);
      const d=input.definition;
      assert.equal(d.title,'Set the table');
      assert.deepEqual(d.days,[1]);
      assert.equal(d.startTime,'17:00');
      assert.equal(d.coins,20);
      assert.equal(d.missedCoins,0);
      assert.deepEqual(d.targets,['videos','games']);
      assert.equal(d.approvalRequired,true);
      // A Monday chore appears under Schedule even if today is a different day.
      const next = new Date(d.startDate+'T12:00:00Z');
      next.setUTCDate(next.getUTCDate()+(d.days[0]+7-next.getUTCDay())%7);
      chores.items.push({...chore,definition:d,date:next.toISOString().slice(0,10),status:'pending',available:false});
    } else {
      assert.equal(input.id,chore.id);
      assert.equal(input.date,date);
      if (operation==='return') assert.equal(input.note,'Please add forks too.');
      const status = operation==='approve'?'approved':'returned';
      chores.items = status==='returned'?[{...chore,status,note:input.note}]:[];
      chores.history.push({...chore,status});
    }
    chores.revision++;
    return chores;
  }
  function saveStore(input) {
    actions.push(input.kind);
    assert.equal(input.kind,recipe.action);
    assert.ok(input.id);
    if (input.kind==='gift') {
      const gifts=recipe.id==='gift-family'?balances:balances.slice(0,1);
      assert.equal(input.amount,25);
      assert.equal(input.reason,'Thanks for helping!');
      assert.deepEqual(input.studentIds,gifts.map(b=>b.studentId).sort());
      for (const {wallet} of gifts) {
        wallet.balance+=input.amount;
        wallet.totalEarned+=input.amount;
        wallet.revision++;
      }
      return {id:input.id,saved:true,gifts};
    }
    if (input.kind==='catalog') {
      assert.ok(input.itemId);
      assert.equal(input.revision,0);
      const {itemId:id,name,description,price,type,active,dailyLimit:daily_limit}=input;
      assert.deepEqual([name,description,price,type,active,daily_limit],
        ['Family movie night','Choose a movie for us.',75,'privilege',true,1]);
      store.items.unshift({id,name,description,price,type,active,daily_limit,revision:1});
      return {saved:true};
    }
    assert.equal(input.redemptionId,purchase.id);
    assert.equal(input.revision,purchase.revision);
    purchase.status=input.kind==='refund'?'refunded':'fulfilled';
    if(input.kind==='refund') balances[0].wallet.balance+=purchase.coins_spent;
    return {saved:true};
  }
  function saveSchedule(input) {
    const schedule=input.schedule;
    assert.equal(input.revision,sample.rules.revision);
    assert.equal(schedule.enabled,true);
    assert.deepEqual(input.subjects,sample.rules.subjects);
    if (recipe.action==='hours') {
      assert.deepEqual(schedule.days,[1,2,3,4]);
      assert.equal(schedule.start,'09:00');
      assert.equal(schedule.end,'14:00');
      assert.ok(!schedule.attendance?.enabled);
    } else {
      assert.deepEqual(schedule.days,sample.rules.schedule.days);
      if(recipe.action==='day') assert.deepEqual(schedule.exceptions,[{date:'2027-03-15',school:false}]);
      else {
        const {label,start,end}=schedule.breaks[0];
        assert.deepEqual([label,start,end],['Spring break','2027-03-15','2027-03-19']);
      }
    }
    actions.push(recipe.action);
    sample.rules.schedule=schedule;
    return {saved:true,revision:++sample.rules.revision};
  }

  async function bridge(input) {
    if(input.action==='attendance-list') return {rows:[],enabled:false};
    if(input.action==='recovery-backups'&&input.operation==='list') return {settings:{enabled:false},backups:[],devices:[]};
    if(input.action==='chores') return input.operation==='list'?chores:saveChores(input);
    if(input.action==='list-store') return store;
    if(input.action==='store-command') return saveStore(input);
    if(input.action==='save-subjects') return saveSchedule(input);
    if(input.action==='assign-student') {
      assert.equal(input.deviceId,devices[0].id);
      assert.equal(input.studentId,students[1].id);
      Object.assign(devices[0],{student_id:input.studentId,revision:2,acknowledged_revision:2});
      actions.push('assign');
      return {revision:2};
    }
    return base.bridge(input);
  }
  function portal(action,code) {
    assert.equal(action,recipe.action);
    actions.push(action);
    if(action==='download')return {code:'DEMO',expiresAt:new Date(Date.now()+1800000).toISOString()};
    assert.equal(code,'DEMO-CODE');
    return {status:'success',computerName:'Study laptop'};
  }
  function verify() {
    assert.deepEqual(actions,[recipe.action]);
    if (recipe.action==='refund') assert.deepEqual(balances.map(b=>b.wallet.balance),[175,175,225]);
  }
  return {sample, bridge, verify, portal};
};
