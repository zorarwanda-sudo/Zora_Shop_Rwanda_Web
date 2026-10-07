import { redirect } from 'next/navigation';

export default function ShippingRedirect() {
  redirect('/admin/delivery-methods');
}
