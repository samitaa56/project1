from django.contrib import admin
from django.urls import path, include
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)
from django.views.generic import TemplateView  # For React frontend

urlpatterns = [
    # =========================
    # Django Admin
    # =========================
    path("admin/", admin.site.urls),

    # =========================
    # JWT Authentication
    # =========================
    path(
        "api/auth/login/",
        TokenObtainPairView.as_view(),
        name="token_obtain_pair",
    ),
    path(
        "api/auth/refresh/",
        TokenRefreshView.as_view(),
        name="token_refresh",
    ),

    # =========================
    # Tracker App APIs
    # =========================
    path("api/", include("tracker.urls")),
]

# =========================
# React Frontend
# =========================
urlpatterns += [
    path("", TemplateView.as_view(template_name="index.html")),  # Root serves React
]