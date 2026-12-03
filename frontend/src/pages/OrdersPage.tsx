import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useOrderAutoRefresh } from '../hooks/useOrderAutoRefresh'
import { getMyOrders } from '../api/orders'
import type { Order, OrderQuery } from '../types/order'
import type { PagedResponse } from '../types/api'
import { orderParams, parseOrderQuery, localOrderTime, orderInstant } from '../utils/order-query'
import { orderStatusLabels, formatOrderTime } from '../utils/order-display'
import { toApiError } from '../utils/api-error'
import { useAuth } from '../contexts/useAuth'
import { getAccessToken } from '../utils/token-storage'
import { Input } from '../components/ui/Input'
import { Button } from '../components/ui/Button'
import { Pagination } from '../components/ui/Pagination'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/DataState'
const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
function Filters({ query, apply }: { query: OrderQuery; apply: (query: OrderQuery) => void }) {
  const [error, setError] = useState('')
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget), params = orderParams(query)
    const size = String(form.get('size') ?? '')
    if (!/^\d+$/.test(size) || Number(size) < 1 || Number(size) > 50) { setError('Số đơn mỗi trang phải là số nguyên từ 1 đến 50.'); return }
    const from = String(form.get('from') ?? ''), to = String(form.get('to') ?? '')
    if ((from && !orderInstant(from + '+07:00')) || (to && !orderInstant(to + '+07:00')) || (from && to && from >= to)) { setError('Thời gian bắt đầu phải hợp lệ và trước thời gian kết thúc.'); return }
    for (const name of ['status', 'receiverPhone', 'orderCode']) { const value = String(form.get(name) ?? '').trim(); if (value) params.set(name,value); else params.delete(name) }
    for (const [key,value] of [['from',from],['to',to]]) { if (value) params.set(key,new Date(value + '+07:00').toISOString()); else params.delete(key) }
    params.set('size',String(form.get('size') ?? 20));params.delete('page');setError('');apply(parseOrderQuery(params))
  }
  return <form noValidate aria-label="Lọc đơn mua" onSubmit={submit} className="space-y-4 border border-stone-200 bg-white p-5">
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <label className="block font-medium">Trạng thái<select name="status" className="input mt-2" defaultValue={query.status ?? ''}><option value="">Tất cả</option>{Object.entries(orderStatusLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <Input label="Mã đơn" name="orderCode" defaultValue={query.orderCode} />
      <Input label="SĐT người nhận" name="receiverPhone" type="tel" defaultValue={query.receiverPhone} />
      <Input label="Từ thời điểm (giờ Việt Nam)" name="from" type="datetime-local" defaultValue={localOrderTime(query.from)} />
      <Input label="Trước thời điểm (giờ Việt Nam)" name="to" type="datetime-local" defaultValue={localOrderTime(query.to)} />
      <label className="block font-medium">Số đơn mỗi trang<input name="size" className="input mt-2" type="number" min="1" max="50" step="1" defaultValue={query.size} required /></label>
    </div>
    {error && <p role="alert" className="text-red-800">{error}</p>}
    <div className="flex flex-wrap gap-3"><Button type="submit">Áp dụng</Button><Button variant="secondary" onClick={event=>{event.currentTarget.form?.reset();setError('');apply({page:0,size:20})}}>Xóa bộ lọc</Button></div>
  </form>
}
type State = {status:'loading'} | {status:'error';message:string} | {status:'success';data:PagedResponse<Order>}
function Results({ search, pageChange }: {search:string;pageChange:(page:number,replace?:boolean)=>void}) {
  const [state,setState]=useState<State>({status:'loading'})
  const request = useRef<AbortController | null>(null)
  const alive = useRef(false), sequence = useRef(0)
  const query=parseOrderQuery(new URLSearchParams(search))
  const token=getAccessToken()
  const dispose = useCallback(()=>{alive.current=false;++sequence.current;request.current?.abort()},[])
  const load=useCallback(async()=>{
    request.current?.abort();const controller=new AbortController();request.current=controller;const current=++sequence.current
    try{const data=await getMyOrders(parseOrderQuery(new URLSearchParams(search)),controller.signal);if(alive.current&&!controller.signal.aborted&&sequence.current===current&&getAccessToken()===token)setState({status:'success',data})}
    catch(error){if(alive.current&&!controller.signal.aborted&&sequence.current===current&&getAccessToken()===token)setState({status:'error',message:toApiError(error).message})}
  },[search,token])
  useEffect(()=>{alive.current=true;void Promise.resolve().then(load);return dispose},[load,dispose])
  const reload=useCallback(()=>{void load()},[load])
  useOrderAutoRefresh(reload,state.status==='success'&&state.data.items.some(order=>order.orderStatus==='PENDING'))
  useEffect(()=>{if(state.status==='success'&&query.page>0&&query.page>=state.data.totalPages)pageChange(Math.max(0,state.data.totalPages-1),true)},[state,query.page,pageChange])
  if(state.status==='loading'||(state.status==='success'&&query.page>0&&query.page>=state.data.totalPages))return <LoadingState message="Đang tải đơn mua…" />
  if(state.status==='error')return <ErrorState message={state.message} onRetry={reload} />
  const filtered=!!(query.status||query.from||query.to||query.receiverPhone||query.orderCode)
  return <div className="space-y-5"><Button variant="secondary" onClick={reload}>Tải lại danh sách</Button><p role="status">{state.data.totalElements} đơn hàng</p>
    {state.data.items.length===0?<EmptyState message={filtered?'Không có đơn phù hợp bộ lọc.':'Bạn chưa có đơn hàng nào.'}/>:<ul className="space-y-4">{state.data.items.map(order=><li key={order.id} className="space-y-3 border border-stone-200 bg-white p-5">
      <h2 className="break-words text-xl font-medium"><Link className="underline" to={`/account/orders/${encodeURIComponent(order.orderCode)}?${new URLSearchParams({listQuery:search})}`}>{order.orderCode}</Link></h2>
      <p>Ngày đặt: {formatOrderTime(order.createdAt)}</p><p>{orderStatusLabels[order.orderStatus]}</p><p>{order.paymentStatus==='PAID'?'Đã thanh toán':'Chưa thanh toán'}</p>
      <p className="break-words">{order.items.slice(0,2).map(item=>`${item.productName} × ${item.quantity}`).join(' · ')}{order.items.length>2?' …':''}</p>
      <p>Tổng thanh toán: {money.format(order.totalAmount)}</p>
    </li>)}</ul>}
    <Pagination page={query.page} totalPages={state.data.totalPages} onPageChange={pageChange}/>
  </div>
}
function Orders() {
  const [params,setParams]=useSearchParams()
  const query=parseOrderQuery(params), search=orderParams(query).toString()
  useEffect(()=>{if(params.toString()!==search)setParams(search,{replace:true})},[params,search,setParams])
  return <section className="space-y-7"><h1 className="font-brand text-4xl">Đơn mua của tôi</h1>
    <Filters key={`filters:${search}`} query={query} apply={value=>setParams(orderParams(value))}/>
    <Results key={`results:${search}`} search={search} pageChange={(page,replace=false)=>setParams(orderParams({...query,page}),{replace})}/>
  </section>
}
export function OrdersPage(){const{state}=useAuth();if(state.status!=='authenticated'||state.user.role!=='CUSTOMER')return null;return <Orders key={`${state.user.id}:${getAccessToken()}`}/>}

