import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Ticket, ProcurementRequest } from '../types';

export const formatIDR = (amount: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);

export const exportTicketsExcel = (tickets: Ticket[]) => {
  const rows = tickets.map((t) => ({
    'Ticket Code': t.ticketCode,
    Title: t.title,
    Category: t.category,
    Priority: t.priority,
    Status: t.status,
    Requester: t.requester.name,
    Department: t.requester.department.name,
    'Assigned IT': t.assignee?.name || '-',
    'Created At': new Date(t.createdAt).toLocaleString('id-ID'),
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'IT Helpdesk Tickets');
  XLSX.writeFile(workbook, `CorpFlow_Helpdesk_Report_${Date.now()}.xlsx`);
};

export const exportTicketsPDF = (tickets: Ticket[]) => {
  const doc = new jsPDF();
  doc.setFontSize(15);
  doc.text('CorpFlow — IT Helpdesk Operations Report', 14, 18);
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(`Generated on: ${new Date().toLocaleString('id-ID')}`, 14, 24);

  autoTable(doc, {
    startY: 30,
    head: [['Code', 'Issue Title', 'Category', 'Priority', 'Status', 'Requester']],
    body: tickets.map((t) => [
      t.ticketCode,
      t.title,
      t.category,
      t.priority,
      t.status,
      `${t.requester.name} (${t.requester.department.name})`,
    ]),
    styles: { fontSize: 8 },
    headStyles: { fillColor: [15, 23, 42] },
  });

  doc.save(`CorpFlow_Helpdesk_Report_${Date.now()}.pdf`);
};

export const exportProcurementsExcel = (items: ProcurementRequest[]) => {
  const rows = items.map((p) => ({
    'Request Code': p.requestCode,
    'Item Name': p.itemName,
    Quantity: p.quantity,
    'Unit Price (IDR)': p.estimatedPrice,
    'Total Cost (IDR)': p.estimatedPrice * p.quantity,
    Status: p.status,
    Requester: p.requester.name,
    Department: p.requester.department.name,
    'Approved By': p.approvedBy?.name || '-',
    'Created At': new Date(p.createdAt).toLocaleString('id-ID'),
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Procurement Requests');
  XLSX.writeFile(workbook, `CorpFlow_Procurement_Report_${Date.now()}.xlsx`);
};

export const exportProcurementsPDF = (items: ProcurementRequest[]) => {
  const doc = new jsPDF();
  doc.setFontSize(15);
  doc.text('CorpFlow — Internal Procurement & Approval Report', 14, 18);
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(`Generated on: ${new Date().toLocaleString('id-ID')}`, 14, 24);

  autoTable(doc, {
    startY: 30,
    head: [['Code', 'Item', 'Qty', 'Total Est.', 'Status', 'Requester', 'Approver']],
    body: items.map((p) => [
      p.requestCode,
      p.itemName,
      String(p.quantity),
      formatIDR(p.estimatedPrice * p.quantity),
      p.status,
      p.requester.name,
      p.approvedBy?.name || '-',
    ]),
    styles: { fontSize: 8 },
    headStyles: { fillColor: [15, 23, 42] },
  });

  doc.save(`CorpFlow_Procurement_Report_${Date.now()}.pdf`);
};