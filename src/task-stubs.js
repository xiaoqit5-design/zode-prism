/* Task integration is intentionally deferred. Optics and companions remain active. */
const taskControls='[data-zcode-prism-task-disabled]',taskMarkers=taskControls,taskDetails=taskControls,taskApproval=taskControls,taskKeyNode=taskControls;
const needsTaskDetails=()=>false;
const taskPage=(box,pane)=>pane;
function mountTaskSignals(){const read=()=>({busy:false,phase:'idle',turn:null});return {read,refresh:read,active:false,affectsTask:()=>false,destroy(){}};}
function mountTaskFeedback(){return {apply(box){mascot.apply(box,'idle');},preview:()=>false,clear(){},stopFlow(){},suspend(){}};}
function mountTokenCalendar(){return {prefs:{enabled:false,show:false,range:'all'},place(){},change(){},destroy(){}};}
