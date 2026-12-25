import React, { useEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Briefcase,
  CheckSquare,
  MapPin,
  UserCheck,
} from 'lucide-react-native';
import { colors } from '@holstein/design-tokens';
import {
  CRM_TASK_STATUSES,
  CRM_TASK_TYPES,
  LEAD_PRIORITIES,
  LEAD_SOURCES,
  LEAD_STAGES,
} from '@holstein/constants';
import { formatCurrency, formatDate } from '@holstein/shared-utils';
import type { CrmTaskDTO, LeadDTO, SalesVisitDTO } from '@holstein/shared-types';
import { mobileApiClient } from '../../src/lib/api';
import { toFriendlyError } from '../../src/lib/errors';
import {
  ACTIONS,
  canAccessAnyModule,
  canAccessModule,
  MODULE_CODES,
} from '../../src/lib/rbac';
import { useMobileAuthStore } from '../../src/store/mobileAuthStore';
import {
  AccessDeniedCard,
  AppCard,
  EmptyState,
  ErrorBanner,
  FilterChips,
  FormModal,
  KpiCard,
  LabeledInput,
  LoadingState,
  OutlineButton,
  PaginationBar,
  PickerField,
  PrimaryButton,
  ScreenContainer,
  SearchBar,
  StatusBadge,
} from '../../src/components/AppUI';
import { CsvImportModal, shareCsvExport } from '../../src/components/CsvToolsModal';

type CrmSection =
  | 'OVERVIEW'
  | 'LEADS'
  | 'CUSTOMERS'
  | 'OFFICERS'
  | 'VISITS'
  | 'TASKS'
  | 'ORDERS'
  | 'TARGETS';

const PAGE_SIZE = 10;

export default function SalesCrmScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ section?: string }>();
  const queryClient = useQueryClient();
  const user = useMobileAuthStore((s) => s.user);

  const canCrm = canAccessAnyModule(user, [
    MODULE_CODES.SALES_CRM,
    MODULE_CODES.LEADS,
    MODULE_CODES.CUSTOMERS,
    MODULE_CODES.SALES_VISITS,
    MODULE_CODES.CRM_TASKS,
  ]);
  const canManageLeads = canAccessModule(user, MODULE_CODES.LEADS, ACTIONS.CREATE);
  const canUpdateLeads = canAccessModule(user, MODULE_CODES.LEADS, ACTIONS.UPDATE);
  const canAssignLeads = canAccessAnyModule(
    user,
    [MODULE_CODES.SALES_CRM, MODULE_CODES.ADVANCED_CRM],
    ACTIONS.UPDATE,
  );
  const canCreateOrder = canAccessModule(user, MODULE_CODES.ORDERS, ACTIONS.CREATE);

  const [section, setSection] = useState<CrmSection>(
    (params.section as CrmSection) || 'OVERVIEW',
  );
  useEffect(() => {
    if (params.section) setSection(params.section as CrmSection);
  }, [params.section]);

  const [range, setRange] = useState('30d');
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('ALL');
  const [taskStatusFilter, setTaskStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  // Lead Create/Edit/Detail Modals
  const [leadModal, setLeadModal] = useState(false);
  const [editingLead, setEditingLead] = useState<LeadDTO | null>(null);
  const [lName, setLName] = useState('');
  const [lPhone, setLPhone] = useState('');
  const [lEmail, setLEmail] = useState('');
  const [lFarm, setLFarm] = useState('');
  const [lCity, setLCity] = useState('');
  const [lState, setLState] = useState('Punjab');
  const [lTerritory, setLTerritory] = useState('');
  const [lSource, setLSource] = useState('FIELD_VISIT');
  const [lStage, setLStage] = useState('NEW');
  const [lPriority, setLPriority] = useState('MEDIUM');
  const [lInterest, setLInterest] = useState('');
  const [lEstValue, setLEstValue] = useState('');
  const [lNotes, setLNotes] = useState('');
  const [lAssignTo, setLAssignTo] = useState('');

  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const callOutcome = 'Connected — Interested';
  const [assignOfficerId, setAssignOfficerId] = useState('');

  // CSV Import Modals
  const [leadCsvOpen, setLeadCsvOpen] = useState(false);
  const [orderCsvOpen, setOrderCsvOpen] = useState(false);

  // Customer Modals
  const [custModal, setCustModal] = useState(false);
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cCity, setCCity] = useState('');
  const [cState, setCState] = useState('Punjab');
  const [cType, setCType] = useState('DIRECT_FARM');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [custNoteInput, setCustNoteInput] = useState('');

  // Visit Modal
  const [visitModal, setVisitModal] = useState(false);
  const [editingVisit, setEditingVisit] = useState<SalesVisitDTO | null>(null);
  const [vCustomerName, setVCustomerName] = useState('');
  const [vCustomerId, setVCustomerId] = useState('');
  const [vLocation, setVLocation] = useState('');
  const [vDate, setVDate] = useState(new Date().toISOString().slice(0, 10));
  const [vPurpose, setVPurpose] = useState('');
  const [vOutcome, setVOutcome] = useState('');
  const [vStatus, setVStatus] = useState<'PLANNED' | 'COMPLETED' | 'CANCELLED' | 'RESCHEDULED'>('PLANNED');
  const [vRemarks, setVRemarks] = useState('');

  // Task Modal
  const [taskModal, setTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState<CrmTaskDTO | null>(null);
  const [tTitle, setTTitle] = useState('');
  const [tType, setTType] = useState('FOLLOW_UP');
  const [tRelatedType, setTRelatedType] = useState<'LEAD' | 'CUSTOMER' | 'GENERAL'>('LEAD');
  const [tLeadId, setTLeadId] = useState('');
  const [tCustomerId, setTCustomerId] = useState('');
  const [tPriority, setTPriority] = useState('MEDIUM');
  const [tDueDate, setTDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [tStatus, setTStatus] = useState('PENDING');
  const [tRemarks, setTRemarks] = useState('');

  // Book Order Modal
  const [orderModal, setOrderModal] = useState(false);
  const [oCustomerId, setOCustomerId] = useState('');
  const [oProductId, setOProductId] = useState('');
  const [oQty, setOQty] = useState('1');
  const [oNotes, setONotes] = useState('');

  // Queries
  const dashQuery = useQuery({
    queryKey: ['mobile-crm-dash', range],
    queryFn: () => mobileApiClient.crm.getDashboard({ range }).then((r) => r.data),
    enabled: canCrm && section === 'OVERVIEW',
  });

  const leadsQuery = useQuery({
    queryKey: ['mobile-crm-leads'],
    queryFn: () => mobileApiClient.crm.getLeads({ limit: 150 }).then((r) => r.data),
    enabled: canCrm && canAccessModule(user, MODULE_CODES.LEADS),
  });

  const leadDetailQuery = useQuery({
    queryKey: ['mobile-crm-lead-detail', selectedLeadId],
    queryFn: () =>
      mobileApiClient.crm.getLeadById(String(selectedLeadId)).then((r) => r.data),
    enabled: Boolean(selectedLeadId),
  });

  const customersQuery = useQuery({
    queryKey: ['mobile-crm-customers'],
    queryFn: () => mobileApiClient.crm.getCustomers({ limit: 150 }).then((r) => r.data),
    enabled: canCrm && canAccessModule(user, MODULE_CODES.CUSTOMERS),
  });

  const customerDetailQuery = useQuery({
    queryKey: ['mobile-crm-customer-detail', selectedCustomerId],
    queryFn: () =>
      mobileApiClient.crm.getCustomerById(String(selectedCustomerId)).then((r) => r.data),
    enabled: Boolean(selectedCustomerId),
  });

  const officersQuery = useQuery({
    queryKey: ['mobile-crm-officers'],
    queryFn: () => mobileApiClient.crm.getSalesTeam().then((r) => r.data),
    enabled: canCrm,
  });

  const visitsQuery = useQuery({
    queryKey: ['mobile-crm-visits'],
    queryFn: () => mobileApiClient.crm.getVisits({ limit: 150 }).then((r) => r.data),
    enabled: canCrm && canAccessModule(user, MODULE_CODES.SALES_VISITS),
  });

  const tasksQuery = useQuery({
    queryKey: ['mobile-crm-tasks'],
    queryFn: () => mobileApiClient.crm.getTasks({ limit: 150 }).then((r) => r.data),
    enabled: canCrm && canAccessModule(user, MODULE_CODES.CRM_TASKS),
  });

  const ordersQuery = useQuery({
    queryKey: ['mobile-orders'],
    queryFn: () => mobileApiClient.commerce.getOrders({ limit: 120 }).then((r) => r.data),
    enabled: canCrm && canAccessModule(user, MODULE_CODES.ORDERS),
  });

  const productsQuery = useQuery({
    queryKey: ['mobile-crm-products'],
    queryFn: () => mobileApiClient.catalog.getProducts({ limit: 120 }).then((r) => r.data),
    enabled: canCrm && orderModal,
  });

  const targetsQuery = useQuery({
    queryKey: ['mobile-crm-targets'],
    queryFn: () => mobileApiClient.crm.getTargets().then((r) => r.data),
    enabled: canCrm && canAccessModule(user, MODULE_CODES.SALES_TARGETS),
  });

  // Mutations
  const saveLeadMut = useMutation({
    mutationFn: () => {
      const body = {
        name: lName.trim(),
        phone: lPhone.trim(),
        email: lEmail.trim() || undefined,
        farmOrBusinessName: lFarm.trim() || undefined,
        city: lCity.trim() || undefined,
        state: lState.trim() || undefined,
        territory: lTerritory.trim() || undefined,
        source: lSource,
        stage: lStage,
        priority: lPriority,
        productInterest: lInterest.trim() || undefined,
        estimatedBusinessValue: lEstValue ? Number(lEstValue) : undefined,
        notes: lNotes.trim() || undefined,
        assignedToId: lAssignTo || undefined,
      };
      return editingLead
        ? mobileApiClient.crm.updateLead(editingLead._id, body)
        : mobileApiClient.crm.createLead(body);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-crm-leads'] });
      queryClient.invalidateQueries({ queryKey: ['mobile-crm-dash'] });
      setLeadModal(false);
      Alert.alert('Saved', editingLead ? 'Lead updated.' : 'Lead created.');
    },
    onError: (err) => Alert.alert('Lead Error', toFriendlyError(err)),
  });

  const addLeadNoteMut = useMutation({
    mutationFn: () =>
      mobileApiClient.crm.addLeadNote(String(selectedLeadId), noteInput.trim()),
    onSuccess: () => {
      setNoteInput('');
      queryClient.invalidateQueries({ queryKey: ['mobile-crm-lead-detail', selectedLeadId] });
    },
    onError: (err) => Alert.alert('Error', toFriendlyError(err)),
  });

  const addLeadCallMut = useMutation({
    mutationFn: () =>
      mobileApiClient.crm.addLeadCallLog(String(selectedLeadId), {
        direction: 'OUTGOING',
        outcome: callOutcome,
        notes: 'Logged via mobile app',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-crm-lead-detail', selectedLeadId] });
      Alert.alert('Logged', 'Call log added to lead history.');
    },
    onError: (err) => Alert.alert('Error', toFriendlyError(err)),
  });

  const assignLeadMut = useMutation({
    mutationFn: () =>
      mobileApiClient.crm.assignLead(String(selectedLeadId), {
        assignedToId: assignOfficerId,
        reason: 'Assigned from mobile CRM',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-crm-lead-detail', selectedLeadId] });
      queryClient.invalidateQueries({ queryKey: ['mobile-crm-leads'] });
      Alert.alert('Assigned', 'Lead reassigned cleanly.');
    },
    onError: (err) => Alert.alert('Assignment Error', toFriendlyError(err)),
  });

  const claimLeadMut = useMutation({
    mutationFn: (id: string) =>
      mobileApiClient.crm.assignLead(id, {
        assignedToId: String(user?._id || ''),
        reason: 'Self-assigned by Telecaller on Mobile App',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-crm-lead-detail', selectedLeadId] });
      queryClient.invalidateQueries({ queryKey: ['mobile-crm-leads'] });
      queryClient.invalidateQueries({ queryKey: ['mobile-crm-tasks'] });
      Alert.alert('Assigned', 'Lead assigned to you!');
    },
    onError: (err) => Alert.alert('Assignment Error', toFriendlyError(err)),
  });

  const convertLeadMut = useMutation({
    mutationFn: (id: string) => mobileApiClient.crm.convertLeadToCustomer(id, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-crm-leads'] });
      queryClient.invalidateQueries({ queryKey: ['mobile-crm-customers'] });
      setSelectedLeadId(null);
      Alert.alert('Converted', 'Lead converted to Customer.');
    },
    onError: (err) => Alert.alert('Convert Failed', toFriendlyError(err)),
  });

  const confirmForSalesMut = useMutation({
    mutationFn: (id: string) =>
      mobileApiClient.crm.updateLead(id, {
        stage: 'CONFIRMED',
        stageNote: 'Confirmed by Telecaller on Mobile App — forwarded to Field Sales',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-crm-lead-detail', selectedLeadId] });
      queryClient.invalidateQueries({ queryKey: ['mobile-crm-leads'] });
      queryClient.invalidateQueries({ queryKey: ['mobile-crm-tasks'] });
      Alert.alert('Confirmed', 'Lead marked Confirmed and sent to the Field Sales Module!');
    },
    onError: (err) => Alert.alert('Update Failed', toFriendlyError(err)),
  });

  const saveCustMut = useMutation({
    mutationFn: () =>
      mobileApiClient.crm.createCustomer({
        name: cName.trim(),
        phone: cPhone.trim(),
        email: cEmail.trim().toLowerCase(),
        city: cCity.trim() || undefined,
        state: cState.trim() || undefined,
        customerType: cType,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-crm-customers'] });
      setCustModal(false);
      setCName('');
      setCPhone('');
      setCEmail('');
      Alert.alert('Customer Added', 'Unified customer account created.');
    },
    onError: (err) => Alert.alert('Customer Error', toFriendlyError(err)),
  });

  const addCustNoteMut = useMutation({
    mutationFn: () =>
      mobileApiClient.crm.addCustomerNote(String(selectedCustomerId), custNoteInput.trim()),
    onSuccess: () => {
      setCustNoteInput('');
      queryClient.invalidateQueries({
        queryKey: ['mobile-crm-customer-detail', selectedCustomerId],
      });
    },
    onError: (err) => Alert.alert('Error', toFriendlyError(err)),
  });

  const saveVisitMut = useMutation({
    mutationFn: () => {
      const body = {
        customerId: vCustomerId || undefined,
        customerName: vCustomerName.trim(),
        location: vLocation.trim(),
        visitDate: vDate,
        purpose: vPurpose.trim(),
        outcome: vOutcome.trim() || 'PENDING',
        status: vStatus,
        remarks: vRemarks.trim() || undefined,
      };
      return editingVisit
        ? mobileApiClient.crm.updateVisit(editingVisit._id, body)
        : mobileApiClient.crm.createVisit(body);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-crm-visits'] });
      setVisitModal(false);
      Alert.alert('Saved', 'Field visit saved.');
    },
    onError: (err) => Alert.alert('Visit Error', toFriendlyError(err)),
  });

  const saveTaskMut = useMutation({
    mutationFn: () => {
      const body = {
        title: tTitle.trim(),
        taskType: tType,
        relatedType: tRelatedType,
        leadId: tRelatedType === 'LEAD' ? tLeadId || undefined : undefined,
        customerId: tRelatedType === 'CUSTOMER' ? tCustomerId || undefined : undefined,
        priority: tPriority,
        dueDate: tDueDate,
        status: tStatus,
        remarks: tRemarks.trim() || undefined,
      };
      return editingTask
        ? mobileApiClient.crm.updateTask(editingTask._id, body)
        : mobileApiClient.crm.createTask(body);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-crm-tasks'] });
      setTaskModal(false);
      Alert.alert('Saved', 'Task / follow-up saved.');
    },
    onError: (err) => Alert.alert('Task Error', toFriendlyError(err)),
  });

  const createOrderMut = useMutation({
    mutationFn: () =>
      mobileApiClient.crm.createOrder({
        customerId: oCustomerId,
        items: [{ productId: oProductId, quantity: Number(oQty) || 1 }],
        notes: oNotes.trim() || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-orders'] });
      setOrderModal(false);
      setOQty('1');
      setONotes('');
      Alert.alert('Order Booked', 'Sales order created in centralized system.');
    },
    onError: (err) => Alert.alert('Order Error', toFriendlyError(err)),
  });

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (leadsQuery.data || []).filter((l) => {
      if (stageFilter !== 'ALL' && l.stage !== stageFilter) return false;
      if (q) {
        const hay = `${l.name} ${l.leadNumber || ''} ${l.phone} ${l.city || ''} ${l.farmOrBusinessName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [leadsQuery.data, stageFilter, search]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (customersQuery.data || []).filter((c) => {
      if (!q) return true;
      return `${c.name} ${c.phone} ${c.email} ${c.city || ''}`.toLowerCase().includes(q);
    });
  }, [customersQuery.data, search]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (tasksQuery.data || []).filter((t) => {
      if (taskStatusFilter !== 'ALL' && t.status !== taskStatusFilter) return false;
      if (q) {
        return `${t.title} ${t.leadName || ''} ${t.customerName || ''}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [tasksQuery.data, taskStatusFilter, search]);

  if (!canCrm) {
    return (
      <ScreenContainer title="Sales CRM" onBack={() => router.back()}>
        <AccessDeniedCard onBack={() => router.back()} />
      </ScreenContainer>
    );
  }

  const openLeadCreate = () => {
    setEditingLead(null);
    setLName('');
    setLPhone('');
    setLEmail('');
    setLFarm('');
    setLCity('');
    setLState('Punjab');
    setLTerritory('');
    setLSource('FIELD_VISIT');
    setLStage('NEW');
    setLPriority('MEDIUM');
    setLInterest('');
    setLEstValue('');
    setLNotes('');
    setLAssignTo('');
    setLeadModal(true);
  };

  const openLeadEdit = (lead: LeadDTO) => {
    setEditingLead(lead);
    setLName(lead.name);
    setLPhone(lead.phone);
    setLEmail(lead.email || '');
    setLFarm(lead.farmOrBusinessName || lead.companyName || '');
    setLCity(lead.city || '');
    setLState(lead.state || 'Punjab');
    setLTerritory(lead.territory || '');
    setLSource(String(lead.source || 'FIELD_VISIT'));
    setLStage(String(lead.stage || 'NEW'));
    setLPriority(lead.priority || 'MEDIUM');
    setLInterest(lead.productInterest || '');
    setLEstValue(
      lead.estimatedBusinessValue !== undefined ? String(lead.estimatedBusinessValue) : '',
    );
    setLNotes(lead.notes || '');
    setLAssignTo(lead.assignedToId || '');
    setLeadModal(true);
  };

  return (
    <ScreenContainer
      title="Sales CRM"
      subtitle="Leads, Customers, Visits, Tasks & Targets"
      onBack={() => router.back()}
      headerRight={
        section === 'LEADS' && canManageLeads ? (
          <PrimaryButton
            label="+ Lead"
            onPress={openLeadCreate}
            style={{ paddingVertical: 8, paddingHorizontal: 12 }}
          />
        ) : section === 'CUSTOMERS' ? (
          <PrimaryButton
            label="+ Customer"
            onPress={() => setCustModal(true)}
            style={{ paddingVertical: 8, paddingHorizontal: 12 }}
          />
        ) : section === 'VISITS' ? (
          <PrimaryButton
            label="+ Visit"
            onPress={() => {
              setEditingVisit(null);
              setVCustomerId('');
              setVCustomerName('');
              setVLocation('');
              setVDate(new Date().toISOString().slice(0, 10));
              setVPurpose('');
              setVOutcome('');
              setVStatus('PLANNED');
              setVRemarks('');
              setVisitModal(true);
            }}
            style={{ paddingVertical: 8, paddingHorizontal: 12 }}
          />
        ) : section === 'TASKS' ? (
          <PrimaryButton
            label="+ Task"
            onPress={() => {
              setEditingTask(null);
              setTTitle('');
              setTType('FOLLOW_UP');
              setTRelatedType('LEAD');
              setTLeadId('');
              setTCustomerId('');
              setTPriority('MEDIUM');
              setTDueDate(new Date().toISOString().slice(0, 10));
              setTStatus('PENDING');
              setTRemarks('');
              setTaskModal(true);
            }}
            style={{ paddingVertical: 8, paddingHorizontal: 12 }}
          />
        ) : section === 'ORDERS' && canCreateOrder ? (
          <PrimaryButton
            label="+ Order"
            onPress={() => {
              if (!oCustomerId && customersQuery.data?.[0]) {
                setOCustomerId(customersQuery.data[0]._id);
              }
              setOrderModal(true);
            }}
            style={{ paddingVertical: 8, paddingHorizontal: 12 }}
          />
        ) : undefined
      }
    >
      <FilterChips
        selected={section}
        onSelect={(v) => {
          setSection(v as CrmSection);
          setPage(1);
          setSearch('');
        }}
        options={[
          { label: 'Overview', value: 'OVERVIEW' },
          { label: 'Leads', value: 'LEADS' },
          { label: 'Customers', value: 'CUSTOMERS' },
          { label: 'Officers', value: 'OFFICERS' },
          { label: 'Visits', value: 'VISITS' },
          { label: 'Tasks', value: 'TASKS' },
          { label: 'Orders', value: 'ORDERS' },
          { label: 'Targets', value: 'TARGETS' },
        ]}
      />

      {/* OVERVIEW */}
      {section === 'OVERVIEW' ? (
        <>
          <FilterChips
            selected={range}
            onSelect={setRange}
            options={[
              { label: 'Today / 7D', value: '7d' },
              { label: '30 Days', value: '30d' },
              { label: '90 Days', value: '90d' },
            ]}
          />
          {dashQuery.isError ? (
            <ErrorBanner message={toFriendlyError(dashQuery.error)} onRetry={dashQuery.refetch} />
          ) : null}
          {dashQuery.isLoading ? (
            <LoadingState message="Loading CRM overview..." />
          ) : dashQuery.data ? (
            <>
              <View style={styles.kpiGrid}>
                <KpiCard
                  label="Total Leads"
                  value={dashQuery.data.summary.totalLeads}
                  hint={`${dashQuery.data.summary.newLeads} new`}
                  icon={<Briefcase size={16} color={colors.primary} />}
                  tone="green"
                  style={{ flex: 1 }}
                />
                <KpiCard
                  label="Converted"
                  value={dashQuery.data.summary.convertedLeads}
                  icon={<UserCheck size={16} color={colors.info} />}
                  tone="blue"
                  style={{ flex: 1 }}
                />
              </View>
              <View style={styles.kpiGrid}>
                <KpiCard
                  label="Open Tasks"
                  value={dashQuery.data.summary.pendingTasks}
                  hint={`${dashQuery.data.summary.overdueTasks} overdue`}
                  icon={<CheckSquare size={16} color={colors.warning} />}
                  tone="amber"
                  style={{ flex: 1 }}
                />
                <KpiCard
                  label="Today Visits"
                  value={dashQuery.data.summary.todaysVisits}
                  icon={<MapPin size={16} color={colors.secondary} />}
                  tone="gold"
                  style={{ flex: 1 }}
                />
              </View>
              <AppCard>
                <Text style={styles.cardHeading}>Pipeline Breakdown</Text>
                {(dashQuery.data.leadStatusBreakdown || []).map((b) => (
                  <View key={b.stage} style={styles.pipeRow}>
                    <Text style={styles.pipeLabel}>{b.label || b.stage}</Text>
                    <Text style={styles.pipeVal}>
                      {b.count} ({formatCurrency(b.value)})
                    </Text>
                  </View>
                ))}
              </AppCard>
            </>
          ) : null}
        </>
      ) : null}

      {/* LEADS */}
      {section === 'LEADS' ? (
        <>
          <SearchBar
            value={search}
            onChangeText={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search lead name, phone, city..."
          />
          <FilterChips
            selected={stageFilter}
            onSelect={(v) => {
              setStageFilter(v);
              setPage(1);
            }}
            options={[
              { label: 'All Stages', value: 'ALL' },
              ...LEAD_STAGES.map((s) => ({ label: s.replace(/_/g, ' '), value: s })),
            ]}
          />
          <View style={styles.csvRow}>
            <OutlineButton
              label="Download CSV"
              onPress={() =>
                shareCsvExport(
                  'Holstein Leads Export',
                  [
                    { key: 'leadNumber', label: 'Lead Number' },
                    { key: 'name', label: 'Name' },
                    { key: 'phone', label: 'Phone' },
                    { key: 'email', label: 'Email' },
                    { key: 'city', label: 'City' },
                    { key: 'state', label: 'State' },
                    { key: 'stage', label: 'Stage' },
                    { key: 'priority', label: 'Priority' },
                    { key: 'source', label: 'Source' },
                    { key: 'assignedToName', label: 'Assigned To' },
                  ],
                  filteredLeads.map((l) => ({
                    leadNumber: l.leadNumber || '',
                    name: l.name,
                    phone: l.phone,
                    email: l.email || '',
                    city: l.city || '',
                    state: l.state || '',
                    stage: l.stage,
                    priority: l.priority || 'MEDIUM',
                    source: l.source,
                    assignedToName: l.assignedToName || '',
                  })),
                )
              }
              style={{ flex: 1, paddingVertical: 8 }}
            />
            {canManageLeads ? (
              <OutlineButton
                label="Import CSV"
                onPress={() => setLeadCsvOpen(true)}
                style={{ flex: 1, paddingVertical: 8 }}
              />
            ) : null}
          </View>

          {leadsQuery.isLoading ? (
            <LoadingState message="Loading leads..." />
          ) : filteredLeads.length === 0 ? (
            <EmptyState title="No leads found" message="Add a new lead or adjust filters." />
          ) : (
            <>
              {filteredLeads
                .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                .map((lead) => (
                  <AppCard
                    key={lead._id}
                    onPress={() => {
                      setSelectedLeadId(lead._id);
                      setAssignOfficerId(lead.assignedToId || '');
                    }}
                  >
                    <View style={styles.topRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.code}>
                          {lead.leadNumber || 'LEAD'} • {lead.source}
                        </Text>
                        <Text style={styles.title}>{lead.name}</Text>
                      </View>
                      <StatusBadge label={String(lead.stage)} />
                    </View>
                    <Text style={styles.meta}>
                      {lead.phone}
                      {lead.city ? ` • ${lead.city}` : ''}
                      {lead.assignedToName ? ` • Owner: ${lead.assignedToName}` : ''}
                    </Text>
                    {canUpdateLeads ? (
                      <OutlineButton
                        label="Edit"
                        onPress={() => openLeadEdit(lead)}
                        style={{ marginTop: 8, paddingVertical: 6 }}
                      />
                    ) : null}
                  </AppCard>
                ))}
              <PaginationBar
                page={page}
                totalPages={Math.max(1, Math.ceil(filteredLeads.length / PAGE_SIZE))}
                totalItems={filteredLeads.length}
                onPageChange={setPage}
              />
            </>
          )}
        </>
      ) : null}

      {/* CUSTOMERS */}
      {section === 'CUSTOMERS' ? (
        <>
          <SearchBar
            value={search}
            onChangeText={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search customer name, phone, email..."
          />
          {customersQuery.isLoading ? (
            <LoadingState message="Loading customers..." />
          ) : filteredCustomers.length === 0 ? (
            <EmptyState title="No customers found" message="Convert leads or add customers." />
          ) : (
            <>
              {filteredCustomers
                .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                .map((c) => (
                  <AppCard
                    key={c._id}
                    onPress={() => setSelectedCustomerId(c._id)}
                  >
                    <View style={styles.topRow}>
                      <Text style={styles.title}>{c.name}</Text>
                      <StatusBadge label={c.customerStatus || 'ACTIVE'} />
                    </View>
                    <Text style={styles.meta}>
                      {c.phone} • {c.email}
                    </Text>
                    <Text style={styles.sub}>
                      {c.city || '—'} • Orders: {c.totalOrders ?? 0}
                    </Text>
                  </AppCard>
                ))}
              <PaginationBar
                page={page}
                totalPages={Math.max(1, Math.ceil(filteredCustomers.length / PAGE_SIZE))}
                totalItems={filteredCustomers.length}
                onPageChange={setPage}
              />
            </>
          )}
        </>
      ) : null}

      {/* OFFICERS */}
      {section === 'OFFICERS' ? (
        officersQuery.isLoading ? (
          <LoadingState message="Loading sales officers..." />
        ) : (officersQuery.data || []).length === 0 ? (
          <EmptyState title="No sales officers found" message="Team members appear here." />
        ) : (
          (officersQuery.data || []).map((o) => (
            <AppCard key={o.userId}>
              <View style={styles.topRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.code}>{o.roleCode.replace(/_/g, ' ')}</Text>
                  <Text style={styles.title}>{o.name}</Text>
                </View>
                <StatusBadge
                  label={o.isPresentToday ? 'PRESENT' : 'ACTIVE'}
                  tone={o.isPresentToday ? 'success' : 'neutral'}
                />
              </View>
              <Text style={styles.meta}>
                {o.phone} • {o.region || o.territory || 'All Territories'}
              </Text>
              <Text style={styles.sub}>
                Leads: {o.assignedLeadsCount} • Converted: {o.convertedLeadsCount} • Pending Tasks: {o.pendingTasksCount}
              </Text>
            </AppCard>
          ))
        )
      ) : null}

      {/* VISITS */}
      {section === 'VISITS' ? (
        visitsQuery.isLoading ? (
          <LoadingState message="Loading field visits..." />
        ) : !(visitsQuery.data || []).length ? (
          <EmptyState title="No field visits logged" message="Schedule your first customer visit." />
        ) : (
          (visitsQuery.data || []).map((v) => (
            <AppCard key={v._id}>
              <View style={styles.topRow}>
                <Text style={styles.title}>{v.customerName}</Text>
                <StatusBadge label={v.status} />
              </View>
              <Text style={styles.meta}>
                {v.location} • {formatDate(v.visitDate)}
              </Text>
              <Text style={styles.sub}>
                Purpose: {v.purpose} • Outcome: {v.outcome}
              </Text>
              <OutlineButton
                label="Update / Complete Visit"
                onPress={() => {
                  setEditingVisit(v);
                  setVCustomerId(v.customerId || '');
                  setVCustomerName(v.customerName);
                  setVLocation(v.location);
                  setVDate(String(v.visitDate).slice(0, 10));
                  setVPurpose(v.purpose);
                  setVOutcome(v.outcome);
                  setVStatus(v.status);
                  setVRemarks(v.remarks || '');
                  setVisitModal(true);
                }}
                style={{ marginTop: 10, paddingVertical: 7 }}
              />
            </AppCard>
          ))
        )
      ) : null}

      {/* TASKS */}
      {section === 'TASKS' ? (
        <>
          <FilterChips
            selected={taskStatusFilter}
            onSelect={(v) => {
              setTaskStatusFilter(v);
              setPage(1);
            }}
            options={[
              { label: 'All', value: 'ALL' },
              ...CRM_TASK_STATUSES.map((s) => ({ label: s.replace(/_/g, ' '), value: s })),
            ]}
          />
          {tasksQuery.isLoading ? (
            <LoadingState message="Loading tasks..." />
          ) : filteredTasks.length === 0 ? (
            <EmptyState title="No follow-up tasks" message="Create a task for any lead or customer." />
          ) : (
            filteredTasks.map((t) => (
              <AppCard key={t._id}>
                <View style={styles.topRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.code}>
                      {t.taskType} • {t.priority}
                    </Text>
                    <Text style={styles.title}>{t.title}</Text>
                  </View>
                  <StatusBadge label={t.status} />
                </View>
                <Text style={styles.meta}>
                  Due: {formatDate(t.dueDate)}
                  {t.leadName ? ` • Lead: ${t.leadName}` : ''}
                  {t.customerName ? ` • Customer: ${t.customerName}` : ''}
                </Text>
                <OutlineButton
                  label="Update Status / Reschedule"
                  onPress={() => {
                    setEditingTask(t);
                    setTTitle(t.title);
                    setTType(t.taskType);
                    setTRelatedType(t.relatedType);
                    setTLeadId(t.leadId || '');
                    setTCustomerId(t.customerId || '');
                    setTPriority(t.priority);
                    setTDueDate(String(t.dueDate).slice(0, 10));
                    setTStatus(t.status);
                    setTRemarks(t.remarks || '');
                    setTaskModal(true);
                  }}
                  style={{ marginTop: 10, paddingVertical: 7 }}
                />
              </AppCard>
            ))
          )}
        </>
      ) : null}

      {/* ORDERS */}
      {section === 'ORDERS' ? (
        <>
          <View style={styles.csvRow}>
            <OutlineButton
              label="Export CSV"
              onPress={() =>
                shareCsvExport(
                  'CRM Orders Export',
                  [
                    { key: 'orderNumber', label: 'Order Number' },
                    { key: 'customerName', label: 'Customer Name' },
                    { key: 'orderStatus', label: 'Status' },
                    { key: 'grandTotal', label: 'Total' },
                    { key: 'createdAt', label: 'Date' },
                  ],
                  (ordersQuery.data || []).map((o) => ({
                    orderNumber: o.orderNumber,
                    customerName: o.customerName || '',
                    orderStatus: o.orderStatus,
                    grandTotal: o.grandTotal,
                    createdAt: o.createdAt,
                  })),
                )
              }
              style={{ flex: 1, paddingVertical: 8 }}
            />
            {canCreateOrder ? (
              <OutlineButton
                label="Import CSV"
                onPress={() => setOrderCsvOpen(true)}
                style={{ flex: 1, paddingVertical: 8 }}
              />
            ) : null}
          </View>
          {ordersQuery.isLoading ? (
            <LoadingState message="Loading orders..." />
          ) : (ordersQuery.data || []).length === 0 ? (
            <EmptyState title="No orders found" message="Book a new sales order cleanly." />
          ) : (
            (ordersQuery.data || []).slice(0, 25).map((o) => (
              <AppCard key={o._id} onPress={() => router.push(`/order/${o._id}`)}>
                <View style={styles.topRow}>
                  <Text style={styles.title}>{o.orderNumber}</Text>
                  <Text style={styles.amount}>{formatCurrency(o.grandTotal)}</Text>
                </View>
                <Text style={styles.meta}>
                  {o.customerName || 'Customer'} • {formatDate(o.createdAt)}
                </Text>
                <StatusBadge label={o.orderStatus} />
              </AppCard>
            ))
          )}
        </>
      ) : null}

      {/* TARGETS */}
      {section === 'TARGETS' ? (
        targetsQuery.isLoading ? (
          <LoadingState message="Loading sales targets..." />
        ) : !(targetsQuery.data || []).length ? (
          <EmptyState title="No targets configured" message="Sales targets appear here." />
        ) : (
          (targetsQuery.data || []).map((t) => {
            const pct =
              t.targetRevenue > 0
                ? Math.min(100, Math.round((t.achievedRevenue / t.targetRevenue) * 100))
                : 0;
            const remaining = Math.max(0, t.targetRevenue - t.achievedRevenue);
            return (
              <AppCard key={t._id}>
                <View style={styles.topRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.code}>
                      {t.periodLabel} • {t.hierarchyLevel}
                    </Text>
                    <Text style={styles.title}>{t.salesOfficerName || 'Team Target'}</Text>
                  </View>
                  <StatusBadge label={`${pct}%`} tone={pct >= 80 ? 'success' : 'gold'} />
                </View>
                <Text style={styles.meta}>
                  Target: {formatCurrency(t.targetRevenue)} • Achieved:{' '}
                  {formatCurrency(t.achievedRevenue)}
                </Text>
                <Text style={styles.sub}>Remaining: {formatCurrency(remaining)}</Text>
              </AppCard>
            );
          })
        )
      ) : null}

      {/* Lead Create/Edit Modal */}
      <FormModal
        visible={leadModal}
        title={editingLead ? 'Edit Lead' : 'Create Lead'}
        onClose={() => setLeadModal(false)}
        submitLabel="Save Lead"
        submitting={saveLeadMut.isPending}
        onSubmit={() => {
          if (!lName.trim() || !lPhone.trim()) {
            Alert.alert('Validation', 'Lead name and phone number are required.');
            return;
          }
          saveLeadMut.mutate();
        }}
      >
        <LabeledInput label="Lead Name" required value={lName} onChangeText={setLName} />
        <LabeledInput label="Phone Number" required value={lPhone} onChangeText={setLPhone} keyboardType="phone-pad" />
        <LabeledInput label="Email" value={lEmail} onChangeText={setLEmail} keyboardType="email-address" />
        <LabeledInput label="Farm / Business Name" value={lFarm} onChangeText={setLFarm} />
        <LabeledInput label="City" value={lCity} onChangeText={setLCity} />
        <LabeledInput label="State" value={lState} onChangeText={setLState} />
        <LabeledInput label="Territory" value={lTerritory} onChangeText={setLTerritory} />
        <PickerField
          label="Source"
          value={lSource}
          options={LEAD_SOURCES.map((s) => ({ label: s.replace(/_/g, ' '), value: s }))}
          onSelect={setLSource}
        />
        <PickerField
          label="Stage"
          value={lStage}
          options={LEAD_STAGES.map((s) => ({ label: s.replace(/_/g, ' '), value: s }))}
          onSelect={setLStage}
        />
        <PickerField
          label="Priority"
          value={lPriority}
          options={LEAD_PRIORITIES.map((s) => ({ label: s, value: s }))}
          onSelect={setLPriority}
        />
        <LabeledInput label="Product Interest" value={lInterest} onChangeText={setLInterest} />
        <LabeledInput label="Est. Value (INR)" value={lEstValue} onChangeText={setLEstValue} keyboardType="numeric" />
        {(officersQuery.data?.length || 0) > 0 && canAssignLeads ? (
          <PickerField
            label="Assign Officer"
            value={lAssignTo}
            options={[
              { label: '-- Auto Assign / Unassigned --', value: '' },
              ...(officersQuery.data || []).map((o) => ({ label: o.name, value: o.userId })),
            ]}
            onSelect={setLAssignTo}
          />
        ) : null}
        <LabeledInput label="Notes" multiline value={lNotes} onChangeText={setLNotes} />
      </FormModal>

      {/* Lead Detail Modal */}
      <FormModal
        visible={Boolean(selectedLeadId)}
        title={leadDetailQuery.data?.name || 'Lead Details'}
        onClose={() => setSelectedLeadId(null)}
      >
        {leadDetailQuery.isLoading ? (
          <LoadingState message="Loading lead profile..." />
        ) : leadDetailQuery.data ? (
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <StatusBadge label={String(leadDetailQuery.data.stage).replace(/_/g, ' ')} />
              {leadDetailQuery.data.uniqueTaskNumber ? (
                <StatusBadge label={`Task: ${leadDetailQuery.data.uniqueTaskNumber}`} tone="gold" />
              ) : null}
            </View>
            <Text style={styles.meta}>
              Phone: {leadDetailQuery.data.phone}
              {leadDetailQuery.data.email ? `\nEmail: ${leadDetailQuery.data.email}` : ''}
              {leadDetailQuery.data.productInterest
                ? `\nProduct: ${leadDetailQuery.data.productInterest}`
                : ''}
              {leadDetailQuery.data.city
                ? `\nLocation: ${leadDetailQuery.data.city}${leadDetailQuery.data.state ? `, ${leadDetailQuery.data.state}` : ''}`
                : ''}
              {leadDetailQuery.data.telecallerName
                ? `\nTelecaller: ${leadDetailQuery.data.telecallerName}`
                : ''}
              {leadDetailQuery.data.fieldSalesName
                ? `\nField Salesman: ${leadDetailQuery.data.fieldSalesName}`
                : ''}
            </Text>
            {!leadDetailQuery.data.assignedToId && user?._id ? (
              <PrimaryButton
                label="Assign to Me (Claim Lead)"
                loading={claimLeadMut.isPending}
                onPress={() => claimLeadMut.mutate(leadDetailQuery.data!._id)}
              />
            ) : null}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <OutlineButton
                label="Log Call"
                onPress={() => addLeadCallMut.mutate()}
                style={{ flex: 1, paddingVertical: 8 }}
              />
              {!['CONFIRMED', 'TRANSFERRED_TO_SALES', 'WON'].includes(
                String(leadDetailQuery.data.stage),
              ) ? (
                <PrimaryButton
                  label="Confirm for Sales"
                  loading={confirmForSalesMut.isPending}
                  onPress={() => confirmForSalesMut.mutate(leadDetailQuery.data!._id)}
                  style={{ flex: 1, paddingVertical: 8 }}
                />
              ) : !leadDetailQuery.data.convertedCustomerId ? (
                <PrimaryButton
                  label="Convert Customer"
                  onPress={() => convertLeadMut.mutate(leadDetailQuery.data!._id)}
                  style={{ flex: 1, paddingVertical: 8 }}
                />
              ) : null}
            </View>
            {canAssignLeads && (officersQuery.data?.length || 0) > 0 ? (
              <AppCard>
                <PickerField
                  label="Assign Sales Officer"
                  value={assignOfficerId}
                  options={(officersQuery.data || []).map((o) => ({
                    label: o.name,
                    value: o.userId,
                  }))}
                  onSelect={setAssignOfficerId}
                />
                <PrimaryButton
                  label="Confirm Assignment"
                  disabled={!assignOfficerId}
                  onPress={() => assignLeadMut.mutate()}
                />
              </AppCard>
            ) : null}
            <AppCard>
              <LabeledInput
                label="Add Follow-up Note"
                value={noteInput}
                onChangeText={setNoteInput}
                placeholder="Write interaction summary..."
              />
              <PrimaryButton
                label="Add Note"
                disabled={!noteInput.trim()}
                onPress={() => addLeadNoteMut.mutate()}
              />
            </AppCard>
            {(leadDetailQuery.data.notesList || []).map((n, idx) => (
              <AppCard key={idx}>
                <Text style={styles.title}>{n.text}</Text>
                <Text style={styles.sub}>
                  {n.authorName || 'Officer'} • {formatDate(n.createdAt, true)}
                </Text>
              </AppCard>
            ))}
          </View>
        ) : null}
      </FormModal>

      {/* Customer Detail Modal */}
      <FormModal
        visible={Boolean(selectedCustomerId)}
        title={customerDetailQuery.data?.customer.name || 'Customer Profile'}
        onClose={() => setSelectedCustomerId(null)}
      >
        {customerDetailQuery.isLoading ? (
          <LoadingState message="Loading customer details..." />
        ) : customerDetailQuery.data ? (
          <View style={{ gap: 10 }}>
            <Text style={styles.meta}>
              {customerDetailQuery.data.customer.phone} • {customerDetailQuery.data.customer.email}
            </Text>
            <Text style={styles.sub}>
              Orders: {customerDetailQuery.data.orders.length} • Visits: {customerDetailQuery.data.visits.length} • Tasks: {customerDetailQuery.data.tasks.length}
            </Text>
            {canCreateOrder ? (
              <PrimaryButton
                label="Create Order for Customer"
                onPress={() => {
                  const id = customerDetailQuery.data!.customer._id;
                  setSelectedCustomerId(null);
                  setOCustomerId(id);
                  setOrderModal(true);
                }}
              />
            ) : null}
            <LabeledInput
              label="Add Customer Note"
              value={custNoteInput}
              onChangeText={setCustNoteInput}
            />
            <OutlineButton
              label="Save Note"
              disabled={!custNoteInput.trim()}
              onPress={() => addCustNoteMut.mutate()}
            />
          </View>
        ) : null}
      </FormModal>

      {/* Create Customer Modal */}
      <FormModal
        visible={custModal}
        title="Add Customer"
        onClose={() => setCustModal(false)}
        submitLabel="Save Customer"
        submitting={saveCustMut.isPending}
        onSubmit={() => {
          if (!cName.trim() || !cPhone.trim() || !cEmail.trim()) {
            Alert.alert('Validation', 'Name, phone, and email are required.');
            return;
          }
          saveCustMut.mutate();
        }}
      >
        <LabeledInput label="Name" required value={cName} onChangeText={setCName} />
        <LabeledInput label="Phone" required value={cPhone} onChangeText={setCPhone} keyboardType="phone-pad" />
        <LabeledInput label="Email" required value={cEmail} onChangeText={setCEmail} keyboardType="email-address" />
        <LabeledInput label="City" value={cCity} onChangeText={setCCity} />
        <LabeledInput label="State" value={cState} onChangeText={setCState} />
        <PickerField
          label="Customer Type"
          value={cType}
          options={[
            { label: 'Direct Farm', value: 'DIRECT_FARM' },
            { label: 'Dealer', value: 'DEALER' },
            { label: 'Retail', value: 'RETAIL' },
          ]}
          onSelect={setCType}
        />
      </FormModal>

      {/* Visit Modal */}
      <FormModal
        visible={visitModal}
        title={editingVisit ? 'Update Field Visit' : 'Schedule Field Visit'}
        onClose={() => setVisitModal(false)}
        submitLabel="Save Visit"
        submitting={saveVisitMut.isPending}
        onSubmit={() => {
          if (!vCustomerName.trim() || !vLocation.trim() || !vPurpose.trim()) {
            Alert.alert('Validation', 'Customer name, location, and purpose are required.');
            return;
          }
          saveVisitMut.mutate();
        }}
      >
        <PickerField
          label="Select Existing Customer (Optional)"
          value={vCustomerId}
          options={[
            { label: '-- Custom / Lead Visit --', value: '' },
            ...(customersQuery.data || []).map((c) => ({ label: c.name, value: c._id })),
          ]}
          onSelect={(cid) => {
            setVCustomerId(cid);
            const match = (customersQuery.data || []).find((c) => c._id === cid);
            if (match) setVCustomerName(match.name);
          }}
        />
        <LabeledInput label="Customer / Farm Name" required value={vCustomerName} onChangeText={setVCustomerName} />
        <LabeledInput label="Location" required value={vLocation} onChangeText={setVLocation} />
        <LabeledInput label="Visit Date (YYYY-MM-DD)" required value={vDate} onChangeText={setVDate} />
        <LabeledInput label="Purpose" required value={vPurpose} onChangeText={setVPurpose} />
        <PickerField
          label="Status"
          value={vStatus}
          options={[
            { label: 'Planned', value: 'PLANNED' },
            { label: 'Completed', value: 'COMPLETED' },
            { label: 'Rescheduled', value: 'RESCHEDULED' },
            { label: 'Cancelled', value: 'CANCELLED' },
          ]}
          onSelect={(v) => setVStatus(v as 'PLANNED' | 'COMPLETED' | 'CANCELLED' | 'RESCHEDULED')}
        />
        <LabeledInput label="Outcome" value={vOutcome} onChangeText={setVOutcome} />
        <LabeledInput label="Remarks" multiline value={vRemarks} onChangeText={setVRemarks} />
      </FormModal>

      {/* Task Modal */}
      <FormModal
        visible={taskModal}
        title={editingTask ? 'Update Task' : 'Create Follow-up Task'}
        onClose={() => setTaskModal(false)}
        submitLabel="Save Task"
        submitting={saveTaskMut.isPending}
        onSubmit={() => {
          if (!tTitle.trim() || !tDueDate.trim()) {
            Alert.alert('Validation', 'Title and due date are required.');
            return;
          }
          saveTaskMut.mutate();
        }}
      >
        <LabeledInput label="Task Title" required value={tTitle} onChangeText={setTTitle} />
        <PickerField
          label="Task Type"
          value={tType}
          options={CRM_TASK_TYPES.map((t) => ({ label: t.replace(/_/g, ' '), value: t }))}
          onSelect={setTType}
        />
        <PickerField
          label="Related To"
          value={tRelatedType}
          options={[
            { label: 'Lead', value: 'LEAD' },
            { label: 'Customer', value: 'CUSTOMER' },
            { label: 'General', value: 'GENERAL' },
          ]}
          onSelect={(v) => setTRelatedType(v as 'LEAD' | 'CUSTOMER' | 'GENERAL')}
        />
        {tRelatedType === 'LEAD' ? (
          <PickerField
            label="Select Lead"
            value={tLeadId}
            options={(leadsQuery.data || []).map((l) => ({ label: l.name, value: l._id }))}
            onSelect={setTLeadId}
          />
        ) : null}
        {tRelatedType === 'CUSTOMER' ? (
          <PickerField
            label="Select Customer"
            value={tCustomerId}
            options={(customersQuery.data || []).map((c) => ({ label: c.name, value: c._id }))}
            onSelect={setTCustomerId}
          />
        ) : null}
        <PickerField
          label="Priority"
          value={tPriority}
          options={LEAD_PRIORITIES.map((p) => ({ label: p, value: p }))}
          onSelect={setTPriority}
        />
        <LabeledInput label="Due Date (YYYY-MM-DD)" required value={tDueDate} onChangeText={setTDueDate} />
        <PickerField
          label="Status"
          value={tStatus}
          options={CRM_TASK_STATUSES.map((s) => ({ label: s.replace(/_/g, ' '), value: s }))}
          onSelect={setTStatus}
        />
        <LabeledInput label="Remarks" multiline value={tRemarks} onChangeText={setTRemarks} />
      </FormModal>

      {/* Book Order Modal */}
      <FormModal
        visible={orderModal}
        title="Book Customer Order"
        onClose={() => setOrderModal(false)}
        submitLabel="Create Order"
        submitting={createOrderMut.isPending}
        onSubmit={() => {
          if (!oCustomerId || !oProductId || Number(oQty) <= 0) {
            Alert.alert('Validation', 'Select customer, product, and valid quantity.');
            return;
          }
          createOrderMut.mutate();
        }}
      >
        <PickerField
          label="Customer"
          required
          value={oCustomerId}
          options={(customersQuery.data || []).map((c) => ({
            label: `${c.name} (${c.phone})`,
            value: c._id,
          }))}
          onSelect={setOCustomerId}
        />
        <PickerField
          label="Product"
          required
          value={oProductId}
          options={(productsQuery.data || []).map((p) => ({
            label: `${p.name} — ${formatCurrency(p.sellingPrice)}`,
            value: p._id,
            subtitle: `SKU: ${p.sku} • Stock: ${p.stockQuantity - (p.reservedQuantity || 0)}`,
          }))}
          onSelect={setOProductId}
        />
        <LabeledInput label="Quantity" required value={oQty} onChangeText={setOQty} keyboardType="numeric" />
        <LabeledInput label="Order Notes" multiline value={oNotes} onChangeText={setONotes} />
      </FormModal>

      {/* Leads CSV Import */}
      <CsvImportModal
        visible={leadCsvOpen}
        title="Import Leads CSV"
        duplicateCheckKey="phone"
        existingKeys={new Set((leadsQuery.data || []).map((l) => l.phone.trim().toLowerCase()))}
        columns={[
          { key: 'name', label: 'Name', required: true },
          { key: 'phone', label: 'Phone', required: true },
          { key: 'email', label: 'Email' },
          { key: 'city', label: 'City' },
          { key: 'state', label: 'State' },
          { key: 'source', label: 'Source' },
          { key: 'priority', label: 'Priority' },
          { key: 'productInterest', label: 'Product Interest' },
          { key: 'notes', label: 'Notes' },
        ]}
        onClose={() => setLeadCsvOpen(false)}
        onImportRows={async (rows) => {
          const res = await mobileApiClient.crm.bulkImportLeads(rows, true);
          queryClient.invalidateQueries({ queryKey: ['mobile-crm-leads'] });
          return {
            importedCount: res.data.createdCount,
            skippedCount: res.data.skippedCount,
          };
        }}
      />

      {/* Orders CSV Import */}
      <CsvImportModal
        visible={orderCsvOpen}
        title="Import Orders CSV"
        columns={[
          { key: 'customerEmail', label: 'Customer Email', required: true },
          { key: 'sku', label: 'SKU', required: true },
          { key: 'quantity', label: 'Quantity', required: true },
          { key: 'city', label: 'City' },
          { key: 'notes', label: 'Notes' },
        ]}
        onClose={() => setOrderCsvOpen(false)}
        onImportRows={async (rows) => {
          const payload = rows.map((r) => ({
            customerEmail: r.customerEmail,
            sku: r.sku,
            quantity: Number(r.quantity) || 1,
            city: r.city,
            notes: r.notes,
          }));
          const res = await mobileApiClient.crm.bulkImportOrders(payload);
          queryClient.invalidateQueries({ queryKey: ['mobile-orders'] });
          return {
            importedCount: res.data.createdCount,
            errors: (res.data.errors || []).map((e) => ({
              row: e.row,
              message: e.reason,
            })),
          };
        }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  kpiGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  cardHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 8,
  },
  pipeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  pipeLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  pipeVal: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  csvRow: {
    flexDirection: 'row',
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  code: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.secondary,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginTop: 2,
  },
  amount: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.primary,
  },
  meta: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 5,
  },
  sub: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 3,
  },
});
