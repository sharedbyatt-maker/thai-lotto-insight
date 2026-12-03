import {useCallback,useEffect,useRef,useState} from 'react';
import {Alert,AppState,Linking,Platform,Share} from 'react-native';
import * as Notifications from 'expo-notifications';
import {ActivityIndicator,FlatList,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context';
import {analysisUrl,checkTicket,checkSavedTickets,loadResults,registerPushDevice,type Draw,type Results,type TicketResult} from './api';
import {AndroidAds} from './ads';
import {addSavedTicket,deleteSavedTicket,loadSavedTickets,restoreSavedTickets,updateSavedTickets,type SavedTicket} from './ticket-storage';

type Tab='latest'|'history'|'check'|'tickets';

Notifications.setNotificationHandler({handleNotification:async()=>({shouldPlaySound:true,shouldSetBadge:false,shouldShowBanner:true,shouldShowList:true})});
const tabs:{id:Tab;label:string}[]=[{id:'latest',label:'နောက်ဆုံးရလဒ်'},{id:'history',label:'မှတ်တမ်း'},{id:'check',label:'ထီတိုက်မယ်'},{id:'tickets',label:'သိမ်းထားသောလက်မှတ်'}];
const digit=(v:string)=>v.replace(/[၀-၉]/g,c=>String(c.charCodeAt(0)-0x1040)).replace(/[๐-๙]/g,c=>String(c.charCodeAt(0)-0x0e50));
function Action({label,onPress,disabled}:{label:string;onPress:()=>void;disabled?:boolean}){return <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} style={[s.action,disabled&&s.disabled]}><Text style={s.actionText}>{label}</Text></Pressable>}
function PrizeCard({draw}:{draw:Draw}){return <View style={s.card}><Text style={s.muted}>{draw.drawDate}</Text><Text style={s.label}>ပထမဆု</Text><Text selectable style={s.first}>{draw.firstPrize}</Text><View style={s.rule}/><View style={s.prizes}>{[['ရှေ့ ၃ လုံး',draw.front31+' · '+draw.front32],['နောက် ၃ လုံး',draw.last31+' · '+draw.last32],['နောက်ဆုံး ၂ လုံး',draw.last2]].map(([label,value])=><View key={label} style={s.prize}><Text style={s.muted}>{label}</Text><Text selectable style={s.amount}>{value}</Text></View>)}</View></View>}
function Main(){
 const [tab,setTab]=useState<Tab>('latest'),[data,setData]=useState<Results>(),[loading,setLoading]=useState(true),[loadError,setLoadError]=useState('');
 const [ticket,setTicket]=useState(''),[date,setDate]=useState(''),[checking,setChecking]=useState(false),[checkError,setCheckError]=useState(''),[match,setMatch]=useState<TicketResult>();
 const [selected,setSelected]=useState<Draw>(),[saved,setSaved]=useState<SavedTicket[]>([]),[storageError,setStorageError]=useState(''),[checkingSaved,setCheckingSaved]=useState(false),[backupText,setBackupText]=useState('');
 const [pushBusy,setPushBusy]=useState(false),[pushEnabled,setPushEnabled]=useState(false),[pushMessage,setPushMessage]=useState('');
 async function refreshSaved(){try{setSaved(await loadSavedTickets());setStorageError('')}catch{setStorageError('ဒီဖုန်းထဲက လက်မှတ်စာရင်းကို ဖတ်မရသေးပါ။')}}
 async function fetchResults(){try{setData(await loadResults());setLoadError('')}catch{setLoadError('ရလဒ် ရယူလို့မရသေးပါ။ ပြန်စမ်းကြည့်ပါ။')}finally{setLoading(false)}}
 function openNotificationDestination(value:unknown){
  const path=typeof value==='string'?value.split('?')[0].split('#')[0]:'/';
  if(path==='/2-digit'){
   const url=analysisUrl();
   if(url)void Linking.openURL(url).catch(()=>setPushMessage('၂ လုံး သုံးသပ်ချက် ဖွင့်မရသေးပါ။'));
   return;
  }
  if(path==='/check')setTab('check');
  else if(path==='/my-tickets'||path==='/tickets')setTab('tickets');
  else if(path==='/results'||path==='/history')setTab('history');
  else setTab('latest');
 }
 async function registerAndroidToken(token:string){
  const deviceId='android_'+token.slice(0,70).replace(/[^a-zA-Z0-9_-]/g,'_');
  const result=await registerPushDevice(token,deviceId);
  if(!result.ok)throw new Error('Notification registration failed.');
  setPushEnabled(true);setPushMessage('အသိပေးချက်များ ဖွင့်ထားပါပြီ။');
 }
 async function enablePushNotifications(){
  if(Platform.OS!=='android'){setPushMessage('Android ဖုန်းတွင်သာ အသုံးပြုနိုင်ပါသည်။');return}
  setPushBusy(true);setPushMessage('');
  try{
   await Notifications.setNotificationChannelAsync('updates',{name:'ThaiLotto updates',description:'Lottery results and important app updates',importance:Notifications.AndroidImportance.HIGH,sound:'default',vibrationPattern:[0,250,250,250],lightColor:'#176B4B'});
   const current=await Notifications.getPermissionsAsync();
   const permission=current.granted?current:await Notifications.requestPermissionsAsync();
   if(!permission.granted)throw new Error('ဖုန်း Settings ထဲမှာ ThaiLotto Insight notifications ကို Allow လုပ်ပေးပါ။');
   const deviceToken=await Notifications.getDevicePushTokenAsync();
   if(deviceToken.type!=='android')throw new Error('Android FCM token မရရှိပါ။');
   await registerAndroidToken(deviceToken.data);
  }catch(error){setPushMessage(error instanceof Error?error.message:'Notification ဖွင့်မရသေးပါ။')}finally{setPushBusy(false)}
 }
 useEffect(()=>{
  if(Platform.OS!=='android')return;
  let active=true;
  const tokenSubscription=Notifications.addPushTokenListener(token=>{if(token.type==='android')void registerAndroidToken(token.data).catch(()=>{if(active)setPushMessage('Push token အသစ်ကို မှတ်ပုံတင်မရသေးပါ။')})});
  const receivedSubscription=Notifications.addNotificationReceivedListener(()=>{if(active)setPushMessage('အသိပေးချက်အသစ် ရောက်ရှိပါပြီ။')});
  const handleNotificationResponse=(response:Notifications.NotificationResponse)=>{openNotificationDestination(response.notification.request.content.data?.link);void Notifications.clearLastNotificationResponseAsync()};
  const responseSubscription=Notifications.addNotificationResponseReceivedListener(handleNotificationResponse);
  void Notifications.getLastNotificationResponseAsync().then(response=>{if(active&&response)handleNotificationResponse(response)}).catch(()=>{});
  void Notifications.getPermissionsAsync().then(async permission=>{if(!active||!permission.granted)return;try{await Notifications.setNotificationChannelAsync('updates',{name:'ThaiLotto updates',importance:Notifications.AndroidImportance.HIGH,sound:'default'});const token=await Notifications.getDevicePushTokenAsync();if(active&&token.type==='android')await registerAndroidToken(token.data)}catch{if(active)setPushMessage('Push registration ကို ပြန်စစ်ရန် အသိပေးချက်ခလုတ်ကို နှိပ်ပါ။')}});
  return()=>{active=false;tokenSubscription.remove();receivedSubscription.remove();responseSubscription.remove()};
 },[]);
 useEffect(()=>{void Promise.resolve().then(()=>{void fetchResults();void refreshSaved()})},[]);
 const checkSavedRef=useRef<()=>Promise<void>>(async()=>{});
 async function save(){if(!/^\d{6}$/.test(ticket)||(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date))){setCheckError('ထီနံပါတ် ၆ လုံးနဲ့ ရက်စွဲကို YYYY-MM-DD ပုံစံ ထည့်ပါ။');return}try{setSaved(await addSavedTicket({ticketNumber:ticket,drawDate:date||undefined}));setCheckError('ဒီဖုန်းထဲမှာ သိမ်းပြီးပါပြီ။')}catch{setCheckError('လက်မှတ် သိမ်းမရသေးပါ။')}}
 const checkSaved=useCallback(async()=>{if(checkingSaved)return;setCheckingSaved(true);try{const current=await loadSavedTickets();if(!current.length){setSaved([]);return}const payload=await checkSavedTickets(current.map(x=>({id:x.id,ticket:x.ticketNumber,date:x.drawDate})));const updates=payload.results.flatMap(x=>{if(!x.result)return[];const status=x.result.isWinner===true?'winner':x.result.isWinner===false?'no_win':'incomplete';return[{id:x.id,result:{drawDate:x.result.drawDate,status,matchedPrizes:x.result.matchedPrizes.map(p=>p.category),checkedAt:new Date().toISOString()}}] as const});const newWins=updates.filter(x=>x.result.status==='winner'&&current.find(y=>y.id===x.id)?.notifiedDrawDate!==x.result.drawDate);setSaved(await updateSavedTickets(updates as Parameters<typeof updateSavedTickets>[0]));if(newWins.length){Alert.alert('ThaiLotto Insight',`သိမ်းထားသော လက်မှတ် ${current.length} စောင်ထဲမှ ${newWins.length} စောင် ဆုကိုက်ပါတယ်။`);setSaved(await updateSavedTickets(newWins.map(x=>({id:x.id,result:x.result,notifiedDrawDate:x.result.drawDate})) as Parameters<typeof updateSavedTickets>[0]))}if(payload.failedBatches)setStorageError(`Batch ${payload.failedBatches} ခုကို စစ်မရသေးပါ။ ပြန်စစ်နိုင်ပါတယ်။`)}catch{setStorageError('အလိုအလျောက် ထီတိုက်မရသေးပါ။ နောက်မှ ပြန်စမ်းပါ။')}finally{setCheckingSaved(false)}},[checkingSaved]);
 useEffect(()=>{checkSavedRef.current=checkSaved},[checkSaved]);
 useEffect(()=>{if(tab==='tickets')void checkSavedRef.current()},[tab]);
 useEffect(()=>{const sub=AppState.addEventListener('change',state=>{if(state==='active'&&tab==='tickets')void checkSavedRef.current()});return()=>sub.remove()},[tab]);

 async function remove(id:string){try{setSaved(await deleteSavedTicket(id))}catch{setStorageError('လက်မှတ်ကို ဖျက်မရသေးပါ။')}}
 async function backupTickets(){try{const payload={format:'thai-lotto-tickets',version:1,exportedAt:new Date().toISOString(),tickets:await loadSavedTickets()};await Share.share({title:'ThaiLotto Insight ticket backup',message:JSON.stringify(payload,null,2)})}catch{setStorageError('Backup မထုတ်နိုင်သေးပါ။')}}
 async function restoreTickets(){try{const parsed=JSON.parse(backupText);setSaved(await restoreSavedTickets(parsed));setBackupText('');setStorageError('Backup ပြန်ထည့်ပြီးပါပြီ။')}catch(e){setStorageError(e instanceof Error?e.message:'Backup ပြန်ထည့်မရသေးပါ။')}}
 async function submit(){setMatch(undefined);if(!/^\d{6}$/.test(ticket)||(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date))){setCheckError('ထီနံပါတ် ၆ လုံးနဲ့ ရက်စွဲကို YYYY-MM-DD ပုံစံ ထည့်ပါ။');return}setCheckError('');setChecking(true);try{setMatch(await checkTicket(ticket,date))}catch(e){setCheckError(e instanceof Error?e.message:'ထီလက်မှတ် စစ်လို့မရသေးပါ။')}finally{setChecking(false)}}
 const live=data?.liveDraw;
 const latest=live?{
  drawDate:live.drawDate, firstPrize:live.firstPrize,
  front31:live.front3[0]??'', front32:live.front3[1]??'',
  last31:live.last3[0]??'', last32:live.last3[1]??'', last2:live.last2,
 }:data?.results[0];
 return <SafeAreaView style={s.screen}><View style={s.header}><Text style={s.title}>ThaiLotto Insight</Text><Text style={s.muted}>ထိုင်းအစိုးရထီ ရလဒ်မှတ်တမ်း</Text>{Platform.OS==='android'&&<View style={s.pushCard}><View style={{flex:1}}><Text style={s.label}>ထီရလဒ် အသိပေးချက်</Text><Text style={s.muted}>{pushMessage||(pushEnabled?'အသိပေးချက် ဖွင့်ထားပါပြီ။':'ထီရလဒ်အသစ်နဲ့ အရေးကြီးသတင်းတွေကို ဖုန်းမှာ လက်ခံရယူပါ။')}</Text></View><Pressable accessibilityRole="button" disabled={pushBusy} onPress={()=>void enablePushNotifications()} style={[s.pushButton,pushBusy&&s.disabled]}><Text style={s.actionText}>{pushBusy?'ဖွင့်နေသည်…':pushEnabled?'ပြန်စစ်မယ်':'Noti ဖွင့်မယ်'}</Text></Pressable></View>}</View>
 <View style={s.tabs}>{tabs.map(x=><Pressable key={x.id} accessibilityRole="tab" accessibilityState={{selected:tab===x.id}} style={[s.tab,tab===x.id&&s.selected]} onPress={()=>{setTab(x.id);if(x.id==='tickets')void refreshSaved()}}><Text style={tab===x.id?s.actionText:s.label}>{x.label}</Text></Pressable>)}</View>
 {tab==='check'?<FlatList data={[]} renderItem={()=>null} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content} ListHeaderComponent={<View style={s.card}>
 <Text style={s.label}>ထီလက်မှတ်နံပါတ် ၆ လုံး</Text><TextInput accessibilityLabel="ထီလက်မှတ်နံပါတ်" value={ticket} onChangeText={v=>{setTicket(digit(v).replace(/\D/g,'').slice(0,6));setMatch(undefined)}} keyboardType="number-pad" maxLength={6} placeholder="000000" style={s.input}/>
 <Text style={s.label}>ထီထွက်ရက် · မထည့်ရင် နောက်ဆုံးအကြိမ်</Text><TextInput accessibilityLabel="ထီထွက်ရက်" value={date} onChangeText={v=>{setDate(digit(v));setMatch(undefined)}} maxLength={10} placeholder="YYYY-MM-DD" style={s.input}/>
 <Action label="ဒီဖုန်းထဲမှာ သိမ်းမယ်" onPress={()=>void save()}/><Action label={checking?'စစ်နေပါတယ်…':'ထီတိုက်မယ်'} onPress={()=>void submit()} disabled={checking}/>
 {!!checkError&&<Text accessibilityRole="alert" style={s.warning}>{checkError}</Text>}
 {match&&<View accessibilityLiveRegion="polite" style={s.match}><Text style={s.amount}>{match.isWinner===null?(match.matchedPrizes.length?'နံပါတ်ကိုက်ညီမှုတွေ့ရှိပါသည်။':'ဆုစာရင်းမပြည့်သေးလို့ မဆုံးဖြတ်နိုင်သေးပါ။'):match.isWinner?'ဆုကိုက်ညီပါတယ်':'ဆုမကိုက်ညီပါ'}</Text><Text style={s.muted}>{match.drawDate}</Text>{match.matchedPrizes.map(p=><Text key={p.category+p.matchedNumber} style={s.label}>{p.category.replaceAll('_',' ')} · {p.matchedNumber}</Text>)}</View>}
 </View>}/>:
 tab==='tickets'?<FlatList data={saved} keyExtractor={x=>x.id} contentContainerStyle={s.content} ListHeaderComponent={<>{!!storageError&&<Text style={s.warning}>{storageError}</Text>}<Text style={s.muted}>ဒီဖုန်းထဲမှာသာ သိမ်းထားပါတယ်။ ထီတိုက်ချိန်မှာသာ Server ဆီ ယာယီပို့ပါတယ်။ Server မှာ သိမ်းမထားပါ။ {checkingSaved?'လက်မှတ်တွေကို စစ်ဆေးနေပါတယ်…':'စာမျက်နှာဖွင့်ချိန်မှာ အလိုအလျောက်စစ်ပါတယ်။'}</Text><Action label={checkingSaved?'စစ်ဆေးနေပါတယ်…':'လက်မှတ်တွေ ပြန်စစ်မယ်'} onPress={()=>void checkSaved()} disabled={checkingSaved}/><Action label="Backup ထုတ်မယ်" onPress={()=>void backupTickets()}/><Text style={s.label}>Backup JSON ပြန်ထည့်ရန်</Text><TextInput accessibilityLabel="Backup JSON" multiline value={backupText} onChangeText={setBackupText} placeholder="Backup JSON ကို ဒီနေရာမှာ paste လုပ်ပါ" style={[s.input,{minHeight:110,textAlignVertical:'top',fontSize:12}]}/><Action label="Backup ပြန်ထည့်မယ်" onPress={()=>void restoreTickets()} disabled={!backupText.trim()}/></>} ListEmptyComponent={<View style={s.card}><Text style={s.label}>လက်မှတ် မသိမ်းရသေးပါ</Text><Text style={s.muted}>ထီတိုက်မယ့် စာမျက်နှာမှာ နံပါတ်ထည့်ပြီး သိမ်းနိုင်ပါတယ်။</Text></View>} renderItem={({item})=><View style={s.row}><View><Text selectable style={s.amount}>{item.ticketNumber}</Text><Text style={s.muted}>{item.drawDate||'နောက်ဆုံးအတည်ပြုထီဖွင့်ရက်'} · {item.result?.status==='winner'?'ဆုကိုက်':item.result?.status==='no_win'?'ဆုမကိုက်':item.result?.status==='incomplete'?'စစ်ဆဲ':'ရလဒ်စောင့်နေ'}</Text></View><Pressable accessibilityRole="button" onPress={()=>void remove(item.id)}><Text style={s.warning}>ဖျက်မယ်</Text></Pressable></View>}/>:
 <FlatList data={tab==='history'?data?.results??[]:[]} keyExtractor={x=>x.drawDate} contentContainerStyle={s.content} refreshing={loading} onRefresh={()=>{setLoading(true);void fetchResults()}} ListHeaderComponent={<>{loading&&!data&&<ActivityIndicator color="#176b4b"/>}{!!loadError&&<View style={s.card}><Text style={s.warning}>{loadError}</Text><Action label="ပြန်စမ်းမယ်" onPress={()=>{setLoading(true);void fetchResults()}}/></View>}{data?.status==='stale_data'&&<Text style={s.warning}>ရလဒ်အသစ် မဝင်သေးပါ။ နောက်ဆုံးအတည်ပြုထားတဲ့ ရလဒ်ကို ပြထားပါတယ်။</Text>}{data?.status==='sync_pending'&&<Text style={s.muted}>အတည်ပြုထားတဲ့ ထီရလဒ် မရှိသေးပါ။</Text>}{tab==='latest'&&latest&&<PrizeCard draw={latest}/>}</>} renderItem={({item})=><View><Pressable accessibilityRole="button" onPress={()=>setSelected(selected?.drawDate===item.drawDate?undefined:item.drawDate?item:undefined)} style={s.row}><View><Text style={s.label}>{item.drawDate}</Text><Text style={s.muted}>{item.firstPrize}</Text></View><Text style={s.amount}>{item.last2}</Text></Pressable>{selected?.drawDate===item.drawDate&&<PrizeCard draw={item}/>}</View>}/>}
 <AndroidAds visible={tab==='latest'}/>
 </SafeAreaView>
}
export default function App(){return <SafeAreaProvider><Main/></SafeAreaProvider>}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:'#f4f6f2'},header:{paddingHorizontal:20,paddingVertical:16},title:{color:'#17251f',fontSize:30,fontWeight:'800',letterSpacing:-1},muted:{color:'#68766f',fontSize:13,lineHeight:23},label:{color:'#173e32',fontSize:14,fontWeight:'700',lineHeight:24},tabs:{flexDirection:'row',flexWrap:'wrap',gap:4,paddingHorizontal:16,paddingBottom:6},tab:{flexGrow:1,minWidth:'22%',minHeight:48,alignItems:'center',justifyContent:'center',borderRadius:12,paddingHorizontal:4},selected:{backgroundColor:'#176b4b'},content:{padding:16,paddingBottom:28,gap:10},card:{padding:18,gap:8,backgroundColor:'#fff',borderRadius:18,borderWidth:1,borderColor:'#dae6df'},first:{fontSize:49,color:'#176b4b',fontWeight:'800',letterSpacing:2,fontVariant:['tabular-nums']},rule:{height:1,backgroundColor:'#dae6df',marginVertical:5},prizes:{flexDirection:'row',flexWrap:'wrap',gap:14},prize:{minWidth:85,flexGrow:1},amount:{color:'#17251f',fontSize:19,fontWeight:'800',fontVariant:['tabular-nums'],lineHeight:29},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',padding:14,borderRadius:12,backgroundColor:'#fff'},warning:{color:'#7b430e',lineHeight:25,paddingVertical:5},input:{borderColor:'#aabfb3',borderWidth:1,borderRadius:10,color:'#17251f',minHeight:48,paddingHorizontal:12,fontSize:20},action:{alignItems:'center',justifyContent:'center',backgroundColor:'#176b4b',borderRadius:11,minHeight:48,marginTop:4},disabled:{opacity:.6},actionText:{color:'#fff',fontWeight:'700',lineHeight:24},match:{borderTopWidth:1,borderColor:'#dae6df',paddingTop:12},pushCard:{marginTop:12,padding:12,borderRadius:14,borderWidth:1,borderColor:'#cfe0d5',backgroundColor:'#fff',flexDirection:'row',alignItems:'center',gap:10},pushButton:{backgroundColor:'#176b4b',borderRadius:10,minHeight:42,justifyContent:'center',paddingHorizontal:12}});
