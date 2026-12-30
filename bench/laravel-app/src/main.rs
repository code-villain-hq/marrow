//! The Laravel Rust side of the benchmark: the same endpoints as marrow-app/bench.blood.
use std::process::ExitCode;

use laravel::model::{create, model};
use laravel::prelude::*;
use laravel::validation::Valid;
use serde::Serialize;

#[model]
pub struct Post {
    pub id: i64,
    pub title: String,
    pub body: String,
    pub author: String,
    #[column("created_at")]
    pub written: String,
}

#[model]
pub struct Note {
    pub id: i64,
    pub title: String,
    pub body: String,
}

#[model]
pub struct Member {
    pub id: i64,
    pub email: String,
    pub password: String,
}

#[laravel::input]
#[validate(anyone)]
pub struct StoreNote {
    #[validate(required, max_length(255))]
    title: String,
    #[validate(required)]
    body: String,
}

#[laravel::input]
#[validate(anyone)]
pub struct SignIn {
    #[validate(required)]
    email: String,
    #[validate(required)]
    password: String,
}

#[derive(Serialize)]
struct Item {
    id: i64,
    name: String,
}

#[derive(Serialize)]
struct Greeting {
    message: &'static str,
    items: Vec<Item>,
}

async fn page() -> laravel::Result<impl laravel::http::IntoResponse> {
    Ok(view("page", data! { title => "Welcome" }))
}

async fn posts() -> laravel::Result<impl laravel::http::IntoResponse> {
    let posts = Post::query().order_by(Post::id.desc()).limit(20).get().await?;
    Ok(view("posts", data! { posts, title => "Posts" }))
}

async fn greeting() -> Json<Greeting> {
    let items = (1..11).map(|id| Item { id, name: format!("item number {id}") }).collect();
    Json(Greeting { message: "Hello, World!", items })
}

async fn store_note(Valid(form): Valid<StoreNote>) -> laravel::Result<impl laravel::http::IntoResponse> {
    let note = create!(Note { title: form.title, body: form.body }).await?;
    Ok((laravel::http::StatusCode::CREATED, Json(serde_json::json!({ "id": note.id }))))
}

async fn sign_in(Valid(form): Valid<SignIn>) -> laravel::Result<laravel::http::Response> {
    use laravel::http::IntoResponse;
    let member = Member::query().filter(Member::email.eq(form.email)).first().await?;
    if let Some(member) = member {
        if laravel::hash::check(&form.password, &member.password).await {
            return Ok(Json(serde_json::json!({ "id": member.id, "email": member.email })).into_response());
        }
    }
    let error = serde_json::json!({ "message": "email and password do not match" });
    Ok((laravel::http::StatusCode::UNPROCESSABLE_ENTITY, Json(error)).into_response())
}

/// Only used by run.sh to seed a password made by this framework's hasher.
async fn hash() -> laravel::Result<String> {
    Ok(laravel::hash::make("correct horse battery staple").await?.into_string())
}

fn main() -> ExitCode {
    Application::configure()
        .with_routing(|routing, _| {
            routing
                .web(|route| {
                    route.get("/page", page);
                    route.get("/posts", posts);
                })
                .api_prefix("/stateless")
                .api(|route| {
                    route.get("/json", greeting);
                    route.post("/notes", store_note);
                    route.post("/signin", sign_in);
                    route.get("/hash", hash);
                });
        })
        .create()
        .run()
}
