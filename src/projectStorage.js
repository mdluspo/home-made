let database;
function openDatabase(){
  database ||= new Promise((resolve,reject)=>{
    const request=indexedDB.open('home-made-projects',1);
    request.onupgradeneeded=()=>{for(const name of ['profiles','projects'])request.result.createObjectStore(name,{keyPath:'id'});};
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>{database=null;reject(new Error('Browser storage could not open. Allow site storage and try again.'));};
    request.onblocked=()=>{database=null;reject(new Error('Close other Home, Made tabs, then try again.'));};
  });
  return database;
}
async function operation(store,mode,action){
  const db=await openDatabase();
  return new Promise((resolve,reject)=>{
    const transaction=db.transaction(store,mode),request=action(transaction.objectStore(store));
    transaction.oncomplete=()=>resolve(request.result);
    transaction.onerror=transaction.onabort=()=>reject(new Error('Your project could not be saved on this device. Download a project file to keep a copy.'));
  });
}
export const projectStorage={
  get:(store,id)=>operation(store,'readonly',s=>s.get(id)),
  all:store=>operation(store,'readonly',s=>s.getAll()),
  put:(store,value)=>operation(store,'readwrite',s=>s.put(value)),
};
