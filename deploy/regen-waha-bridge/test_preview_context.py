import sys,tempfile,json,importlib.util
sys.path.insert(0,'/app')
spec=importlib.util.spec_from_file_location('candidate','/tmp/preview-candidate.py');bridge=importlib.util.module_from_spec(spec);spec.loader.exec_module(bridge)
for selected in (True,False):
 with tempfile.TemporaryDirectory() as tmp:
  calls=[];finished=[];pid='preview-00000000-0000-4000-8000-000000000001'
  def request(url,body=None,headers=None,**kwargs):
   assert url in ('http://test/webhook/regen-admin-preview-memory','http://test/dispatch')
   calls.append((url,body));return {'success':True,'messagesCount':2}
  bridge.request=request
  b=bridge.Bridge({'session':'default','n8n_webhook':'http://test/dispatch','enabled':True,'n8n_memory_reset_url':'http://test/webhook/regen-admin-chat-memory-reset','n8n_memory_reset_header':'x-test','n8n_memory_reset_token':'qa'},tmp+'/bridge.sqlite');b.enabled=True
  def admin(operation,**kw):
   if operation=='configuration':return {'systemMessage':'unchanged','revision':'qa'}
   assert operation=='bot_preview'
   if kw['command']=='poll':return {'items':[{'id':pid}]}
   if kw['command']=='claim':return {'allowed':True,'question':'Follow-up','context':{'memorySessionKey':'6289999999991@c.us::deleted:123'} if selected else None}
   if kw['command']=='finish':finished.append(kw);return {'accepted':True}
   raise AssertionError(kw)
  b.admin=admin;b.preview_worker.tick()
  dispatched=calls[-1][1];assert calls[-1][0]=='http://test/dispatch'
  assert dispatched['_regen']['memorySessionKey']==pid
  assert dispatched['payload']['from'].startswith('99999') and dispatched['session']=='regen-experiment'
  assert len(calls)==(2 if selected else 1)
  if selected:assert calls[0][1]=={'sourceKey':'6289999999991@c.us::deleted:123','targetKey':pid}
  token=dispatched['_regen']['token']
  b.submit_reply({'session':'regen-experiment','chatId':dispatched['payload']['from'],'reply_to':token,'text':'Preview only'})
  b.preview_worker.tick();assert finished[0]['text']=='Preview only'
  assert b.query('SELECT count(*) FROM sends')[0][0]==0
  assert b.query('SELECT count(*) FROM replies')[0][0]==0
  b.db.close()
print(json.dumps({'passed':True,'selectedAndFreshContext':True,'copyBeforeDispatch':True,'previewKeyOnly':True,'liveDeliveryQueuesUntouched':True,'customerMessagesSent':0}))
