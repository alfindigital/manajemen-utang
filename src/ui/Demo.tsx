import {useRef,useState} from 'react'
import {createDemoBook,editDemo} from '../application/demo'
import {browserHint,demoSupported} from '../features/start/DemoButton'
import {Frame} from '../features/start/Start'
import type {Save} from './context'
import {Workspace} from './Workspace'

export function Demo(){
  if(!demoSupported)return <Frame>
    <h1>Demo belum bisa dibuka</h1>
    <p>{browserHint}</p>
    <button className="text-action" onClick={()=>window.location.replace('/')}>Kembali ke awal</button>
  </Frame>
  return <Example/>
}

// Mount instead of the local session. Reloading or exiting discards the entire example.
function Example(){
  const [book,setBook]=useState(createDemoBook)
  const latest=useRef(book)
  const save:Save=async(command,operationId)=>{
    latest.current=editDemo(latest.current,command,operationId)
    setBook(latest.current)
  }
  function reset(){
    latest.current=createDemoBook()
    setBook(latest.current)
    window.scrollTo(0,0)
  }
  return <Workspace key={book.bookId+book.activeProfileId} book={book} size={0} writing={false} stale={false}
    demo={{save,reset}}/>
}
