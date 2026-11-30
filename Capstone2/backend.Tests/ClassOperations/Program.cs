using System.Data;
using EduTrack.API.Models.EF;
using EduTrack.API.Models.Entities;
using EduTrack.API.Models.DTOs.Management;
using EduTrack.API.Services.Management;
using EduTrack.API.Services.Management.Implementation;
using EduTrack.API.Repositories.Implementation;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.AspNetCore.Authorization;
using EduTrack.API.Controllers.Management;
using MySqlConnector;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Server.Kestrel.Core;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Encodings.Web;
using EduTrack.API.Repositories.Interfaces;
using EduTrack.API.Services.Interfaces;
using EduTrack.API.Services.Implementation;

var checks = 0;
void Check(bool value, string name) { if (!value) throw new Exception(name); checks++; Console.WriteLine("PASS " + name); }
async Task Reject(Func<Task> action, string name) { try { await action(); } catch (Exception ex) when (ex is ClassRuleException or ArgumentException or InvalidOperationException) { Check(true, name); return; } throw new Exception("Expected rejection: " + name); }
foreach (var from in ClassManagementPolicy.Statuses)
foreach (var to in ClassManagementPolicy.Statuses)
    Check(ClassManagementPolicy.TransitionAllowed(from,to) == ((from,to) is ("upcoming","active") or ("active","inactive") or ("active","completed") or ("inactive","active")), $"Graph {from} -> {to}");
await Reject(() => { ClassManagementPolicy.EnsureMetadataStatus("active","completed"); return Task.CompletedTask; }, "Metadata cannot bypass lifecycle");
ClassManagementPolicy.EnsureMetadataStatus("legacy","legacy"); Check(true,"Unknown legacy status preserved unchanged");
Check(typeof(ClassOperationsController).GetCustomAttributes(typeof(AuthorizeAttribute),true).Cast<AuthorizeAttribute>().Single().Roles == "center_manager,admin_staff", "New controller requires existing management roles");
if (!args.Contains("--mysql")) { Console.WriteLine($"{checks} assertions; relational checks require --mysql on isolated server."); return; }
var cs = new MySqlConnectionStringBuilder { Server="127.0.0.1", Port=33309, UserID="root", Password="", SslMode=MySqlSslMode.Disabled, Pooling=false };
await using (var sql = new MySqlConnection(cs.ConnectionString)) {
    await sql.OpenAsync(); await using var cmd=sql.CreateCommand(); cmd.CommandText="SELECT @@port, @@datadir"; await using var r=await cmd.ExecuteReaderAsync(); await r.ReadAsync();
    if(r.GetInt32(0)!=33309 || !r.GetString(1).Replace('\\','/').Contains("/kan108/implementation/edutrack-enrollment-mysql-")) throw new Exception("Not the isolated KAN108 server; refusing writes.");
}
cs.Database="edutrack_kan108_test_"+Guid.NewGuid().ToString("N");
var options=new DbContextOptionsBuilder<EduTrackDbContext>().UseMySql(cs.ConnectionString,new MySqlServerVersion(new Version(8,0,0))).Options;
EduTrackDbContext Db() => new(options);
ManagementClassService Management(EduTrackDbContext db) => new(new ClassRepository(db),new SubjectRepository(db),new GenericRepository<Grade>(db),db);
var today=DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(7)).Date;
async Task<Class> AddClass(string status="active", int grade=1) { await using var db=Db(); var c=new Class {ClassName="Synthetic Class",SubjectId=1,GradeId=grade,Status=status,StartDate=today.AddDays(-30),EndDate=today.AddDays(30)}; db.Classes.Add(c);await db.SaveChangesAsync();return c; }
UpdateClassDto Metadata(Class c) => new() {ClassName=c.ClassName,SubjectId=c.SubjectId,GradeId=c.GradeId,Status=c.Status,StartDate=c.StartDate,EndDate=c.EndDate};
async Task<User> Student(string status="active",int? grade=1,bool student=true) { await using var db=Db();var u=new User {UserCode=Guid.NewGuid().ToString("N")[..16],FullName="Synthetic Student",PasswordHash="isolated-test",Status=status,GradeId=grade};u.UserRoles.Add(new UserRole {RoleId=student?1:2});db.Users.Add(u);await db.SaveChangesAsync();return u; }
async Task<ClassEnrollmentResult> Enroll(int id, params int[] students) {await using var db=Db();return await new ClassOperationsService(db).Enroll(id,new(){StudentIds=students.ToList()});}
try {
    await using(var db=Db()) { await db.Database.EnsureCreatedAsync(); db.Subjects.AddRange(new Subject {SubjectId=1,SubjectCode="LIVE",SubjectName="Real test catalogue",Status="active"},new Subject {SubjectId=2,SubjectCode="OFF",SubjectName="Inactive",Status="inactive"},new Subject {SubjectId=3,SubjectCode="NEW",SubjectName="New subject",Status="active"});db.Roles.AddRange(new Role{RoleId=1,RoleName="student"},new Role{RoleId=2,RoleName="teacher"});await db.SaveChangesAsync(); }
    var c=await AddClass(); var a=await Student(); var b=await Student();
    var first=await Enroll(c.ClassId,a.UserId,b.UserId,a.UserId);Check(first.NewlyEnrolledStudentIds.Length==2 && first.TotalConfirmed==2,"Multiple students and duplicate IDs");
    var repeat=await Enroll(c.ClassId,a.UserId,b.UserId);Check(repeat.NewlyEnrolledStudentIds.Length==0 && repeat.AlreadyEnrolledStudentIds.Length==2,"Repeated batch idempotent");
    var fresh=await Student();var inactive=await Student("inactive");var mismatch=await Student(grade:2);var missingGrade=await Student(grade:null);var nonstudent=await Student(student:false);
    foreach(var invalid in new[]{inactive.UserId,mismatch.UserId,missingGrade.UserId,nonstudent.UserId,2147483000}) {
        await Reject(()=>Enroll(c.ClassId,fresh.UserId,invalid),"Invalid mixed batch "+invalid);
        await using var db=Db();Check(!await db.StudentClasses.AnyAsync(s=>s.ClassId==c.ClassId&&s.StudentId==fresh.UserId),"Rejected batch has no partial insert");
    }
    await using(var db=Db()){var row=await db.StudentClasses.SingleAsync(s=>s.ClassId==c.ClassId&&s.StudentId==a.UserId);row.Status="dropped";await db.SaveChangesAsync();}
    await Reject(()=>Enroll(c.ClassId,a.UserId),"Dropped history cannot reactivate");
    foreach(var status in new[]{"inactive","completed"}){var stopped=await AddClass(status);await Reject(()=>Enroll(stopped.ClassId,fresh.UserId),"Enrollment rejects "+status);}
    var race=await AddClass();var concurrent=await Task.WhenAll(Enroll(race.ClassId,fresh.UserId),Enroll(race.ClassId,fresh.UserId));
    Check(concurrent.Sum(r=>r.NewlyEnrolledStudentIds.Length)==1 && concurrent.Sum(r=>r.AlreadyEnrolledStudentIds.Length)==1,"Concurrent duplicate batch serialized");
    var rollback=await AddClass();var failOptions=new DbContextOptionsBuilder<EduTrackDbContext>().UseMySql(cs.ConnectionString,new MySqlServerVersion(new Version(8,0,0))).AddInterceptors(new AfterSaveFailure()).Options;
    await Reject(async()=>{await using var db=new EduTrackDbContext(failOptions);await new ClassOperationsService(db).Enroll(rollback.ClassId,new(){StudentIds=[fresh.UserId,b.UserId]});},"Injected failure after INSERT rolls back");
    await using(var db=Db()) Check(!await db.StudentClasses.AnyAsync(s=>s.ClassId==rollback.ClassId),"All inserted batch rows rolled back");
    await using(var db=Db()){var dto=Metadata(c);dto.SubjectId=3;await Reject(()=>Management(db).UpdateClassAsync(c.ClassId,dto),"History prevents reclassification");}
    var blank=await AddClass();
    await using(var db=Db()){var dto=Metadata(blank);dto.SubjectId=3;Check((await Management(db).UpdateClassAsync(blank.ClassId,dto))!.SubjectId==3,"Unreferenced class can change subject");}
    await using(var db=Db()){var dto=Metadata(blank);dto.SubjectId=2;await Reject(()=>Management(db).UpdateClassAsync(blank.ClassId,dto),"Inactive new reference rejected");}
    await using(var db=Db()){var stored=await db.Classes.SingleAsync(x=>x.ClassId==blank.ClassId);stored.SubjectId=2;stored.GradeId=null;await db.SaveChangesAsync();blank=stored;}
    await using(var db=Db()){var dto=Metadata(blank);dto.ClassName="Permitted metadata";Check((await Management(db).UpdateClassAsync(blank.ClassId,dto))!.GradeId==null,"Unchanged inactive reference and legacy null allow metadata edit");}
    foreach(var (from,to) in new[]{("upcoming","active"),("active","inactive"),("inactive","active"),("active","completed")}) {
        var lifecycle=await AddClass(from); if(to=="completed"){await using var db=Db();var row=await db.Classes.FindAsync(lifecycle.ClassId);row!.EndDate=today;await db.SaveChangesAsync();}
        await using var ctx=Db();Check((await new ClassOperationsService(ctx).Transition(lifecycle.ClassId,new(){ExpectedStatus=from,TargetStatus=to})).Status==to,"Allowed lifecycle "+from+" -> "+to);
    }
    var terminal=await AddClass("completed");await using(var db=Db())await Reject(()=>new ClassOperationsService(db).Transition(terminal.ClassId,new(){ExpectedStatus="completed",TargetStatus="active"}),"Completed terminal");
    var stale=await AddClass("upcoming");await using(var db=Db())await Reject(()=>new ClassOperationsService(db).Transition(stale.ClassId,new(){ExpectedStatus="active",TargetStatus="inactive"}),"Stale status rejected");
    var early=await AddClass("upcoming");await using(var db=Db()){var row=await db.Classes.FindAsync(early.ClassId);row!.StartDate=today.AddDays(1);await db.SaveChangesAsync();}await using(var db=Db())await Reject(()=>new ClassOperationsService(db).Transition(early.ClassId,new(){ExpectedStatus="upcoming",TargetStatus="active"}),"Early activation rejected");
    await using(var db=Db())await Reject(()=>new ClassOperationsService(db).Transition(c.ClassId,new(){ExpectedStatus="active",TargetStatus="inactive"}),"Suspension billing decision blocks active enrollment");
    // Hold a parent X lock and prove FK insertion cannot bypass the dependency guard.
    var locked=await AddClass();await using(var db=Db()){await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);await ClassOperationsService.LockClass(db,locked.ClassId);var insert=Task.Run(async()=>{await using var other=Db();other.StudentClasses.Add(new StudentClass{ClassId=locked.ClassId,StudentId=fresh.UserId,EnrolledDate=DateTime.UtcNow});await other.SaveChangesAsync();});await Task.Delay(150);Check(!insert.IsCompleted,"Parent lock blocks concurrent dependency insertion");await tx.CommitAsync();await insert;}
    await using(var db=Db()){var dto=Metadata(locked);dto.SubjectId=3;await Reject(()=>Management(db).UpdateClassAsync(locked.ClassId,dto),"Dependency inserted after lock release protects reclassification");}
    await using(var db=Db()){Check(await db.TuitionInvoices.CountAsync()==0 && await db.Payments.CountAsync()==0,"No invoice/payment mutations");}
    var legacyFlow=await AddClass();
    await using(var db=Db())Check((await new StudentClassRepository(db).EnrollAsync(fresh.UserId,1,[legacyFlow.ClassId])).Any(r=>r.ClassId==legacyFlow.ClassId),"Existing student-oriented enrollment remains available");
    await using(var db=Db())await Reject(()=>new StudentClassRepository(db).EnrollAsync(inactive.UserId,1,[legacyFlow.ClassId]),"Existing endpoint rejects new inactive student enrollment");
    foreach(var historical in new[]{"completed","dropped"}){
        var historyClass=await AddClass();await using(var db=Db()){db.StudentClasses.Add(new StudentClass{ClassId=historyClass.ClassId,StudentId=fresh.UserId,Status=historical});await db.SaveChangesAsync();}await Reject(()=>Enroll(historyClass.ClassId,fresh.UserId),"Retained "+historical+" history rejected");
    }
    foreach(var (from,to) in ClassManagementPolicy.Statuses.SelectMany(from=>ClassManagementPolicy.Statuses.Where(to=>to!=from&&!ClassManagementPolicy.TransitionAllowed(from,to)).Select(to=>(from,to)))){
        var disallowed=await AddClass(from);await using var db=Db();await Reject(()=>new ClassOperationsService(db).Transition(disallowed.ClassId,new(){ExpectedStatus=from,TargetStatus=to}),"Service rejects "+from+" -> "+to);
    }
    var dateClass=await AddClass();await using(var db=Db())await Reject(()=>new ClassOperationsService(db).Transition(dateClass.ClassId,new(){ExpectedStatus="active",TargetStatus="completed"}),"Early completion rejected");
    await using(var db=Db()){var dto=Metadata(dateClass);dto.Status="arbitrary";await Reject(()=>Management(db).UpdateClassAsync(dateClass.ClassId,dto),"Arbitrary status rejected by generic update");}
    var serial=await AddClass("upcoming");async Task<bool> Activate(){try{await using var db=Db();await new ClassOperationsService(db).Transition(serial.ClassId,new(){ExpectedStatus="upcoming",TargetStatus="active"});return true;}catch(ClassRuleException){return false;}}
    Check((await Task.WhenAll(Activate(),Activate())).Count(x=>x)==1,"Concurrent lifecycle commands confirm once and reject stale repeat");
    var resume=await AddClass("inactive");await using(var db=Db()){db.ClassSchedules.Add(new ClassSchedule{ClassId=resume.ClassId,DayOfWeek="Monday",StartTime=TimeSpan.FromHours(9),EndTime=TimeSpan.FromHours(10)});await db.SaveChangesAsync();}
    await using(var db=Db())await Reject(()=>new ClassOperationsService(db).Transition(resume.ClassId,new(){ExpectedStatus="inactive",TargetStatus="active"}),"Resumption with recurring schedules requires conflict review");
    var academic=await AddClass();await using(var db=Db()){var row=await db.Classes.FindAsync(academic.ClassId);row!.EndDate=today;db.Assignments.Add(new Assignment{ClassId=academic.ClassId,Title="Unfinished",DueDate=today.AddDays(1),CreatedBy=fresh.UserId});await db.SaveChangesAsync();}
    await using(var db=Db())await Reject(()=>new ClassOperationsService(db).Transition(academic.ClassId,new(){ExpectedStatus="active",TargetStatus="completed"}),"Unfinished academic work blocks completion");
    var debt=await AddClass();int invoiceId;
    await using(var db=Db()){var row=await db.Classes.FindAsync(debt.ClassId);row!.EndDate=today;var invoice=new TuitionInvoice{ClassId=debt.ClassId,StudentId=b.UserId,AmountDue=100,DueDate=today.AddDays(-1),PeriodMonth=(byte)today.Month,PeriodYear=(short)today.Year,Status="unpaid"};invoice.Payments.Add(new Payment{Amount=25,PaymentMethod="cash"});db.TuitionInvoices.Add(invoice);await db.SaveChangesAsync();invoiceId=invoice.InvoiceId;}
    await using(var db=Db())Check((await new ClassOperationsService(db).Transition(debt.ClassId,new(){ExpectedStatus="active",TargetStatus="completed"})).Status=="completed","Completion does not require debt payment");
    await using(var db=Db()){var invoice=await db.TuitionInvoices.Include(i=>i.Payments).SingleAsync(i=>i.InvoiceId==invoiceId);Check(invoice.AmountDue==100&&invoice.Status=="unpaid"&&invoice.Payments.Single().Amount==25,"Completion preserves outstanding invoice and payment amounts/status");}
    await using(var db=Db()){db.Grades.Add(new Grade{GradeId=20,GradeName="Inactive test grade",Status="inactive"});await db.SaveChangesAsync();}
    var clean=await AddClass();await using(var db=Db()){var dto=Metadata(clean);dto.GradeId=20;await Reject(()=>Management(db).UpdateClassAsync(clean.ClassId,dto),"Inactive new grade rejected");dto.GradeId=9999;await Reject(()=>Management(db).UpdateClassAsync(clean.ClassId,dto),"Missing new grade rejected");}
    // Real HTTP routing/authorization with a test-only authentication scheme on the isolated DB.
    var resumeBilling=await AddClass("inactive");await using(var db=Db()){db.StudentClasses.Add(new StudentClass{ClassId=resumeBilling.ClassId,StudentId=fresh.UserId,Status="dropped"});await db.SaveChangesAsync();}
    await using(var db=Db())await Reject(()=>new ClassOperationsService(db).Transition(resumeBilling.ClassId,new(){ExpectedStatus="inactive",TargetStatus="active"}),"Historical enrollment requires resumption billing review");
    var noEnd=await AddClass();await using(var db=Db()){var row=await db.Classes.FindAsync(noEnd.ClassId);row!.EndDate=null;await db.SaveChangesAsync();}
    await using(var db=Db())await Reject(()=>new ClassOperationsService(db).Transition(noEnd.ClassId,new(){ExpectedStatus="active",TargetStatus="completed"}),"Missing completion date rejected");
    var creation=new CreateClassDto{ClassName="New synthetic class",SubjectId=3,GradeId=1,StartDate=today,EndDate=today.AddMonths(1),Status="upcoming"};
    await using(var db=Db())Check((await Management(db).CreateClassAsync(creation)).SubjectId==3,"Creation accepts active catalogue references");
    creation.SubjectId=2;await using(var db=Db())await Reject(()=>Management(db).CreateClassAsync(creation),"Creation rejects inactive subject");
    creation.SubjectId=3;creation.GradeId=20;await using(var db=Db())await Reject(()=>Management(db).CreateClassAsync(creation),"Creation rejects inactive grade");
    await using(var db=Db())await Reject(()=>new ClassOperationsService(db).Enroll(c.ClassId,new(){StudentIds=Enumerable.Repeat(b.UserId,101).ToList()}),"Batch maximum enforced before deduplication");
    var staffing=await AddClass("inactive");await using(var db=Db())await Reject(()=>new ManagementClassStaffService(new ClassRepository(db),new UserRepository(db),new TeacherClassRepository(db),new TaClassRepository(db),db).AssignTeacherAsync(staffing.ClassId,nonstudent.UserId),"Suspended class rejects new staff assignment");
    var builder=WebApplication.CreateBuilder();builder.Logging.ClearProviders();builder.WebHost.ConfigureKestrel(k=>k.Listen(IPAddress.Loopback,0));
    builder.Services.AddScoped(_=>Db());builder.Services.AddScoped<IClassRepository,ClassRepository>();builder.Services.AddScoped<IClassService,ClassService>();
    builder.Services.AddAuthentication("fixture").AddScheme<AuthenticationSchemeOptions,FixtureAuthentication>("fixture",_=>{});builder.Services.AddAuthorization();builder.Services.AddControllers().AddApplicationPart(typeof(ClassOperationsController).Assembly);
    await using(var app=builder.Build()){
        app.UseAuthentication();app.UseAuthorization();app.MapControllers();await app.StartAsync();using var http=new HttpClient{BaseAddress=new Uri(app.Urls.Single())};
        Check((await http.PostAsJsonAsync($"/api/classes/{legacyFlow.ClassId}/enrollments/bulk",new{studentIds=new[]{b.UserId}})).StatusCode==HttpStatusCode.Unauthorized,"HTTP anonymous bulk rejected 401");
        http.DefaultRequestHeaders.Authorization=new("Fixture","student");Check((await http.PostAsJsonAsync($"/api/classes/{legacyFlow.ClassId}/enrollments/bulk",new{studentIds=new[]{b.UserId}})).StatusCode==HttpStatusCode.Forbidden,"HTTP student bulk rejected 403");
        foreach(var actor in new[]{"center_manager","admin_staff"}){http.DefaultRequestHeaders.Authorization=new("Fixture",actor);Check((await http.PostAsJsonAsync($"/api/classes/{legacyFlow.ClassId}/enrollments/bulk",new{studentIds=new[]{b.UserId}})).IsSuccessStatusCode,"HTTP bulk authorized "+actor);}
        await app.StopAsync();
    }
    checks += await MainIntegrationChecks.Run(options);
    checks += await AvatarHttpChecks.Run(options);
    Console.WriteLine($"PASS {checks} assertions including isolated MySQL relational transactions and HTTP authorization");
} finally { await using var cleanup=Db();await cleanup.Database.EnsureDeletedAsync(); }

sealed class AfterSaveFailure : SaveChangesInterceptor
{
    public override ValueTask<int> SavedChangesAsync(SaveChangesCompletedEventData eventData,int result,CancellationToken cancellationToken=default) => throw new InvalidOperationException("Injected after INSERT, before COMMIT");
}
sealed class FixtureAuthentication(IOptionsMonitor<AuthenticationSchemeOptions> options,ILoggerFactory logger,UrlEncoder encoder) : AuthenticationHandler<AuthenticationSchemeOptions>(options,logger,encoder)
{
    protected override Task<AuthenticateResult> HandleAuthenticateAsync(){var header=Request.Headers.Authorization.ToString();if(!header.StartsWith("Fixture "))return Task.FromResult(AuthenticateResult.NoResult());var role=header[8..];var identity=new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier,"1"),new Claim(ClaimTypes.Role,role)],"fixture");return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(identity),"fixture")));}
}
