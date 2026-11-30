using EduTrack.API.Models.EF;
using Microsoft.EntityFrameworkCore;
using System.Net.Http.Json;
using EduTrack.API.Services.Learning.Implementation;
using EduTrack.API.Services.Teaching.Implementation;
using Microsoft.Extensions.Configuration;
using EduTrack.API.Controllers.Learning;
using EduTrack.API.Controllers.Teaching;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.FileProviders;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Authentication;
using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;

internal static class AvatarHttpChecks {
 public static async Task<int> Run(DbContextOptions<EduTrackDbContext> options){
 var checks=0;void Check(bool ok,string name){if(!ok)throw new Exception(name);checks++;Console.WriteLine("PASS avatar HTTP: "+name);}
 var root=Path.GetFullPath("tmp/main-integration-20261130/avatar-http-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(root);
 await using(var seed=new EduTrackDbContext(options)){var user=await seed.Users.FindAsync(1);user!.Email="avatar-fixture@example.invalid";user.Phone="0901234567";await seed.SaveChangesAsync();}
 var builder=WebApplication.CreateBuilder(new WebApplicationOptions { WebRootPath=root });builder.Logging.ClearProviders();builder.WebHost.ConfigureKestrel(k=>k.Listen(IPAddress.Loopback,0));
 builder.Services.AddScoped(_=>new EduTrackDbContext(options));
 builder.Services.AddAuthentication("fixture").AddScheme<AuthenticationSchemeOptions,FixtureAuthentication>("fixture",_=>{});builder.Services.AddAuthorization();builder.Services.AddControllers().AddApplicationPart(typeof(TeachingUploadController).Assembly);builder.Services.Replace(ServiceDescriptor.Transient<IControllerActivator,AvatarActivator>());
 await using var app=builder.Build();app.UseAuthentication();app.UseAuthorization();app.UseStaticFiles();app.MapControllers();await app.StartAsync();using var http=new HttpClient{BaseAddress=new Uri(app.Urls.Single())};
 var png=Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j/aQAAAAASUVORK5CYII=");
 foreach(var role in new[]{"student","teacher","teaching_assistant"}){
 http.DefaultRequestHeaders.Authorization=new AuthenticationHeaderValue("Fixture",role);var endpoint=role=="student"?"/api/learning/student/1/profile/avatar":"/api/teaching/upload/avatar";
 async Task<HttpResponseMessage> Upload(string name,byte[] bytes){using var form=new MultipartFormDataContent();var content=new ByteArrayContent(bytes);content.Headers.ContentType=new MediaTypeHeaderValue("image/png");form.Add(content,"file",name);return await http.PostAsync(endpoint,form);}
 using(var response=await Upload("avatar.png",png)){Check(response.IsSuccessStatusCode,role+" valid multipart upload");var json=JsonDocument.Parse(await response.Content.ReadAsStringAsync());var url=json.RootElement.GetProperty("avatarUrl").GetString();Check((await http.GetByteArrayAsync(url)).SequenceEqual(png),role+" uploaded image retrieved byte-for-byte");
 var profile=role=="student"?"/api/learning/student/1/profile":"/api/teaching/profile/1";
 using(var failed=await http.PutAsJsonAsync(profile,new{fullName="",avatarUrl=url}))Check(failed.StatusCode==HttpStatusCode.BadRequest,role+" invalid profile save rejected after upload");
 using(var saved=await http.PutAsJsonAsync(profile,new{fullName="Isolated Avatar Fixture",avatarUrl=url}))Check(saved.IsSuccessStatusCode,role+" HTTP profile save confirmed");
 await using(var verify=new EduTrackDbContext(options))Check((await verify.Users.FindAsync(1))!.AvatarUrl==url,role+" avatar persisted in isolated database");}
 using(var response=await Upload("invalid.exe",png))Check(response.StatusCode==HttpStatusCode.BadRequest,role+" invalid extension rejected");
 using(var response=await Upload("empty.png",[]))Check(response.StatusCode==HttpStatusCode.BadRequest,role+" empty upload rejected");
 using(var response=await Upload("large.png",new byte[5*1024*1024+1]))Check(response.StatusCode==HttpStatusCode.BadRequest,role+" oversized upload rejected");
 var env=app.Services.GetRequiredService<IWebHostEnvironment>();var original=env.WebRootPath;var blocked=Path.Combine(root,"blocked-"+role);File.WriteAllText(blocked,"fixture");env.WebRootPath=blocked;
 try{using var response=await Upload("failure.png",png);Check(response.StatusCode==HttpStatusCode.InternalServerError,role+" real filesystem failure returns HTTP 500");}finally{env.WebRootPath=original;}
 }
 var script=Environment.GetEnvironmentVariable("EDUTRACK_AVATAR_BROWSER_SCRIPT");
 if(!string.IsNullOrEmpty(script)){
 var pngPath=Path.Combine(root,"selection.png");File.WriteAllBytes(pngPath,png);
 var start=new System.Diagnostics.ProcessStartInfo("node"){WorkingDirectory=Path.GetFullPath("Capstone2/frontend"),UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,RedirectStandardError=true};start.ArgumentList.Add(Path.GetFullPath(script));start.Environment["AVATAR_TEST_SERVER"]=http.BaseAddress!.ToString();start.Environment["AVATAR_TEST_PNG"]=pngPath;
 using var child=System.Diagnostics.Process.Start(start)!;var stdout=child.StandardOutput.ReadToEndAsync();var stderr=child.StandardError.ReadToEndAsync();await child.WaitForExitAsync();File.WriteAllText("tmp/main-integration-20261130/avatar-e2e.log",await stdout+await stderr);Check(child.ExitCode==0,"combined browser upload/save/images across three roles");
 }
 await app.StopAsync();return checks;
 }
 private sealed class AvatarActivator(IWebHostEnvironment env, EduTrackDbContext db):IControllerActivator{
 public object Create(ControllerContext context)=>context.ActionDescriptor.ControllerTypeInfo.AsType()==typeof(StudentLearningController)?new StudentLearningController(new LearnerDashboardService(db,new ConfigurationBuilder().Build()),null!,null!,null!,null!,null!,db,env):context.ActionDescriptor.ControllerTypeInfo.AsType()==typeof(TeachingProfileController)?new TeachingProfileController(new TeachingProfileService(db)):new TeachingUploadController(env);
 public void Release(ControllerContext context,object controller){}
 }
}
