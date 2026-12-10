from django.conf import settings
from django.db import models


class ErrorDescription(models.Model):
    """
    ErrorDescription model
    """

    id = models.AutoField(primary_key=True, db_column="id")
    component = models.CharField(max_length=32, db_column="component", blank=False, null=False)
    code = models.IntegerField(db_column="code", blank=False, null=False)
    acronym = models.CharField(max_length=64, db_column="acronym", blank=True, null=True)
    diagnostics = models.CharField(max_length=255, db_column="diagnostics", blank=True, null=True)
    description = models.CharField(max_length=4000, db_column="description", blank=True, null=True)
    category = models.IntegerField(db_column="category", blank=True, null=True)

    class Meta:
        managed = False
        app_label = "job"
        db_table = f'"{settings.DB_SCHEMAS['panda']}"."error_descriptions"'
        unique_together = (("component", "code"),)


class JobBaseModel(models.Model):
    """
    Base model for job DB tables
    """

    pandaid = models.BigIntegerField(db_column="pandaid", null=False, primary_key=True)
    creationtime = models.DateTimeField(db_column="creationtime", null=False)
    computingsite = models.CharField(max_length=32, db_column="computingsite", null=True)
    produsername = models.CharField(max_length=64, db_column="produsername", null=True)
    jobstatus = models.CharField(max_length=16, db_column="jobstatus", null=True)
    starttime = models.DateTimeField(db_column="starttime", null=True)
    endtime = models.DateTimeField(db_column="endtime", null=True)
    statechangetime = models.DateTimeField(db_column="statechangetime", null=True)
    jobdefinitionid = models.BigIntegerField(db_column="jobdefinitionid")
    schedulerid = models.CharField(max_length=384, db_column="schedulerid", blank=True)
    pilotid = models.CharField(max_length=600, db_column="pilotid", blank=True)
    creationhost = models.CharField(max_length=384, db_column="creationhost", blank=True)
    modificationtime = models.DateTimeField(db_column="modificationtime")
    modificationhost = models.CharField(max_length=384, db_column="modificationhost", blank=True)
    atlasrelease = models.CharField(max_length=192, db_column="atlasrelease", blank=True)
    transformation = models.CharField(max_length=750, db_column="transformation", blank=True)
    homepackage = models.CharField(max_length=240, db_column="homepackage", blank=True)
    prodserieslabel = models.CharField(max_length=60, db_column="prodserieslabel", blank=True)
    prodsourcelabel = models.CharField(max_length=60, db_column="prodsourcelabel", blank=True)
    produserid = models.CharField(max_length=750, db_column="produserid", blank=True)
    gshare = models.CharField(max_length=750, db_column="gshare", blank=True)
    assignedpriority = models.IntegerField(db_column="assignedpriority")
    currentpriority = models.IntegerField(db_column="currentpriority")
    attemptnr = models.IntegerField(db_column="attemptnr")
    maxattempt = models.IntegerField(db_column="maxattempt")
    jobname = models.CharField(max_length=768, db_column="jobname", blank=True)
    maxcpucount = models.IntegerField(db_column="maxcpucount")
    maxcpuunit = models.CharField(max_length=96, db_column="maxcpuunit", blank=True)
    maxdiskcount = models.IntegerField(db_column="maxdiskcount")
    maxdiskunit = models.CharField(max_length=12, db_column="maxdiskunit", blank=True)
    ipconnectivity = models.CharField(max_length=15, db_column="ipconnectivity", blank=True)
    minramcount = models.IntegerField(db_column="minramcount")
    minramunit = models.CharField(max_length=6, db_column="minramunit", blank=True)
    cpuconsumptiontime = models.BigIntegerField(db_column="cpuconsumptiontime")
    cpuconsumptionunit = models.CharField(max_length=384, db_column="cpuconsumptionunit", blank=True)
    commandtopilot = models.CharField(max_length=750, db_column="commandtopilot", blank=True)
    transexitcode = models.CharField(max_length=384, db_column="transexitcode", blank=True)
    piloterrorcode = models.IntegerField(db_column="piloterrorcode")
    piloterrordiag = models.CharField(max_length=1500, db_column="piloterrordiag", blank=True)
    exeerrorcode = models.IntegerField(db_column="exeerrorcode")
    exeerrordiag = models.CharField(max_length=1500, db_column="exeerrordiag", blank=True)
    superrorcode = models.IntegerField(db_column="superrorcode")
    superrordiag = models.CharField(max_length=750, db_column="superrordiag", blank=True)
    ddmerrorcode = models.IntegerField(db_column="ddmerrorcode")
    ddmerrordiag = models.CharField(max_length=1500, db_column="ddmerrordiag", blank=True)
    brokerageerrorcode = models.IntegerField(db_column="brokerageerrorcode")
    brokerageerrordiag = models.CharField(max_length=750, db_column="brokerageerrordiag", blank=True)
    jobdispatchererrorcode = models.IntegerField(db_column="jobdispatchererrorcode")
    jobdispatchererrordiag = models.CharField(max_length=750, db_column="jobdispatchererrordiag", blank=True)
    taskbuffererrorcode = models.IntegerField(db_column="taskbuffererrorcode")
    taskbuffererrordiag = models.CharField(max_length=900, db_column="taskbuffererrordiag", blank=True)
    computingelement = models.CharField(max_length=384, db_column="computingelement", blank=True)
    proddblock = models.CharField(max_length=765, db_column="proddblock", blank=True)
    dispatchdblock = models.CharField(max_length=765, db_column="dispatchdblock", blank=True)
    destinationdblock = models.CharField(max_length=765, db_column="destinationdblock", blank=True)
    destinationse = models.CharField(max_length=750, db_column="destinationse", blank=True)
    nevents = models.IntegerField(db_column="nevents")
    grid = models.CharField(max_length=150, db_column="grid", blank=True)
    cloud = models.CharField(max_length=150, db_column="cloud", blank=True)
    cpuconversion = models.DecimalField(decimal_places=4, null=True, max_digits=11, db_column="cpuconversion", blank=True)
    sourcesite = models.CharField(max_length=108, db_column="sourcesite", blank=True)
    destinationsite = models.CharField(max_length=108, db_column="destinationsite", blank=True)
    transfertype = models.CharField(max_length=30, db_column="transfertype", blank=True)
    taskid = models.IntegerField(null=True, db_column="taskid", blank=True)
    cmtconfig = models.CharField(max_length=750, db_column="cmtconfig", blank=True)
    proddbupdatetime = models.DateTimeField(null=True, db_column="proddbupdatetime", blank=True)
    lockedby = models.CharField(max_length=384, db_column="lockedby", blank=True)
    relocationflag = models.IntegerField(null=True, db_column="relocationflag", blank=True)
    jobexecutionid = models.BigIntegerField(null=True, db_column="jobexecutionid", blank=True)
    vo = models.CharField(max_length=48, db_column="vo", blank=True)
    pilottiming = models.CharField(max_length=300, db_column="pilottiming", blank=True)
    workinggroup = models.CharField(max_length=60, db_column="workinggroup", blank=True)
    processingtype = models.CharField(max_length=192, db_column="processingtype", blank=True)
    ninputfiles = models.IntegerField(null=True, db_column="ninputfiles", blank=True)
    countrygroup = models.CharField(max_length=60, db_column="countrygroup", blank=True)
    batchid = models.CharField(max_length=240, db_column="batchid", blank=True)
    parentid = models.BigIntegerField(null=True, db_column="parentid", blank=True)
    specialhandling = models.CharField(max_length=240, db_column="specialhandling", blank=True)
    jobsetid = models.BigIntegerField(null=True, db_column="jobsetid", blank=True)
    corecount = models.IntegerField(null=True, db_column="corecount", blank=True)
    ninputdatafiles = models.IntegerField(null=True, db_column="ninputdatafiles", blank=True)
    inputfiletype = models.CharField(max_length=96, db_column="inputfiletype", blank=True)
    inputfileproject = models.CharField(max_length=192, db_column="inputfileproject", blank=True)
    inputfilebytes = models.BigIntegerField(null=True, db_column="inputfilebytes", blank=True)
    noutputdatafiles = models.IntegerField(null=True, db_column="noutputdatafiles", blank=True)
    outputfilebytes = models.BigIntegerField(null=True, db_column="outputfilebytes", blank=True)
    outputfiletype = models.CharField(max_length=32, null=True, db_column="outputfiletype", blank=True)
    jobmetrics = models.CharField(max_length=1500, db_column="jobmetrics", blank=True)
    workqueue_id = models.IntegerField(null=True, db_column="workqueue_id", blank=True)
    actualcorecount = models.IntegerField(null=True, db_column="actualcorecount", blank=True)
    reqid = models.BigIntegerField(null=True, db_column="reqid", blank=True)
    nucleus = models.CharField(max_length=200, db_column="nucleus", blank=True)
    jobsubstatus = models.CharField(null=True, max_length=80, db_column="jobsubstatus", blank=True)
    hs06 = models.BigIntegerField(null=True, db_column="hs06", blank=True)
    maxrss = models.BigIntegerField(null=True, db_column="maxrss", blank=True)
    maxvmem = models.BigIntegerField(null=True, db_column="maxvmem", blank=True)
    maxswap = models.BigIntegerField(null=True, db_column="maxswap", blank=True)
    maxpss = models.BigIntegerField(null=True, db_column="maxpss", blank=True)
    avgrss = models.BigIntegerField(null=True, db_column="avgrss", blank=True)
    avgvmem = models.BigIntegerField(null=True, db_column="avgvmem", blank=True)
    avgswap = models.BigIntegerField(null=True, db_column="avgswap", blank=True)
    avgpss = models.BigIntegerField(null=True, db_column="avgpss", blank=True)
    maxwalltime = models.BigIntegerField(null=True, db_column="maxwalltime", blank=True)
    resourcetype = models.CharField(null=True, max_length=80, db_column="resource_type", blank=True)
    failedattempt = models.IntegerField(null=True, db_column="failedattempt", blank=True)
    totrchar = models.BigIntegerField(null=True, db_column="totrchar", blank=True)
    totwchar = models.BigIntegerField(null=True, db_column="totwchar", blank=True)
    totrbytes = models.BigIntegerField(null=True, db_column="totrbytes", blank=True)
    totwbytes = models.BigIntegerField(null=True, db_column="totwbytes", blank=True)
    raterchar = models.BigIntegerField(null=True, db_column="raterchar", blank=True)
    ratewchar = models.BigIntegerField(null=True, db_column="ratewchar", blank=True)
    raterbytes = models.BigIntegerField(null=True, db_column="raterbytes", blank=True)
    ratewbytes = models.BigIntegerField(null=True, db_column="ratewbytes", blank=True)
    diskio = models.BigIntegerField(null=True, db_column="diskio", blank=True)
    memoryleak = models.BigIntegerField(null=True, db_column="memory_leak", blank=True)
    memoryleakx2 = models.BigIntegerField(null=True, db_column="memory_leak_x2", blank=True)
    container_name = models.CharField(max_length=765, db_column="container_name", blank=True)
    hs06sec = models.BigIntegerField(null=True, db_column="hs06sec", blank=True)
    eventservice = models.IntegerField(null=True, db_column="eventservice", blank=True)
    job_label = models.CharField(max_length=20, db_column="job_label", blank=True)
    meancorecount = models.BigIntegerField(null=True, db_column="meancorecount", blank=True)
    gco2_regional = models.BigIntegerField(null=True, db_column="gco2_regional", blank=True)
    gco2_global = models.BigIntegerField(null=True, db_column="gco2_global", blank=True)
    cpu_architecture_level = models.CharField(max_length=20, db_column="cpu_architecture_level", blank=True)

    jedi_task = models.ForeignKey(
        "task.JediTask", on_delete=models.DO_NOTHING, db_column="jeditaskid", to_field="jeditaskid", db_constraint=False, related_name="%(class)s_jobs"
    )

    class Meta:
        abstract = True
        managed = False
        indexes = [
            models.Index(fields=["pandaid"]),
            models.Index(fields=["jobname"]),
            models.Index(fields=["jeditaskid", "pandaid"]),
            models.Index(fields=["jobsetid"]),
            models.Index(fields=["reqid"]),
            models.Index(fields=["workqueue_id", "cloud", "jobstatus", "prodsourcelabel", "currentpriority"]),
            models.Index(fields=["statechangetime"]),
            models.Index(fields=["prodsourcelabel", "computingsite", "jobstatus"]),
            models.Index(fields=["produsername"]),
        ]


class JobsDefined4(JobBaseModel):
    """
    JobsDefined4 model - jobs that have been defined but not yet actively running.
    """

    class Meta:
        managed = False
        app_label = "job"
        db_table = f'"{settings.DB_SCHEMAS["panda"]}"."jobsdefined4"'


class JobsActive4(JobBaseModel):
    """
    JobsActive4 model - jobs in the active state
    """

    class Meta:
        managed = False
        app_label = "job"
        db_table = f'"{settings.DB_SCHEMAS["panda"]}"."jobsactive4"'


class JobsArchived4(JobBaseModel):
    """
    JobsArchived4 model - jobs in their final state that have been archived from the active table, typically younger than 4 days.
    """

    class Meta:
        managed = False
        app_label = "job"
        db_table = f'"{settings.DB_SCHEMAS["panda"]}"."jobsarchived4"'


class JobsArchived(JobBaseModel):
    """
    JobsArchived model - jobs in their final state, typically older than 4 days.
    """

    class Meta:
        managed = False
        app_label = "job"
        db_table = f'"{settings.DB_SCHEMAS["panda_arch"]}"."jobsarchived"'


class JediJobRetryHistory(models.Model):
    """
    JediJobRetryHistory model - links a job (oldpandaid) to the job that replaced it (newpandaid), e.g. on retry, merge or jobset retry.
    """

    pk = models.CompositePrimaryKey("jeditaskid", "oldpandaid", "newpandaid")
    jeditaskid = models.BigIntegerField(db_column="jeditaskid")
    oldpandaid = models.BigIntegerField(db_column="oldpandaid")
    newpandaid = models.BigIntegerField(db_column="newpandaid")
    ins_utc_tstamp = models.BigIntegerField(db_column="ins_utc_tstamp", null=True, blank=True)
    relationtype = models.CharField(max_length=48, db_column="relationtype", null=True, blank=True)
    originpandaid = models.BigIntegerField(db_column="originpandaid", null=True, blank=True)

    class Meta:
        managed = False
        app_label = "job"
        db_table = f'"{settings.DB_SCHEMAS["panda"]}"."jedi_job_retry_history"'
        indexes = [
            models.Index(fields=["jeditaskid", "oldpandaid", "newpandaid"]),
            models.Index(fields=["jeditaskid"]),
        ]
