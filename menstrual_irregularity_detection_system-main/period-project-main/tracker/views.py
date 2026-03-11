# tracker/views.py
import numpy as np
from django.db import transaction

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, generics
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.exceptions import PermissionDenied

from django.core.mail import send_mail
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode
from django.utils.encoding import force_bytes, force_str
from django.contrib.auth.tokens import default_token_generator
from django.contrib.auth.models import User
from .models import Cycle
from .serializers import (
    CyclePredictionInputSerializer,
    SignupSerializer,
    SaveCycleSerializer,
    CycleListSerializer,
    SymptomSerializer,
    CycleReportSerializer,
)
from .ml_utils import predict_both


# ======================================================
# AI Prediction API
# ======================================================
class CyclePredictionView(APIView):
    """
    ✅ Predict endpoint:
    - If cycle_lengths NOT sent:
        - If authenticated: fetch last N avg_cycle_length values from DB
        - If not authenticated: return error
    """
    permission_classes = [AllowAny]

    def post(self, request):
        data = request.data.copy()
        used_db_history = False

        # --------------------------------------------------
        # 1) If cycle_lengths missing -> try DB history
        # --------------------------------------------------
        if not data.get("cycle_lengths"):
            if request.user and request.user.is_authenticated:
                n = int(data.get("history_n", 5))

                cycles = (
                    Cycle.objects.filter(user=request.user)
                    .exclude(avg_cycle_length__isnull=True)
                    .order_by("-created_at")[:n]
                )

                cycle_lengths_from_db = [int(c.avg_cycle_length) for c in cycles][::-1]

                if len(cycle_lengths_from_db) < 2:
                    return Response(
                        {"error": "Please save at least 2 cycles first to enable prediction."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                data["cycle_lengths"] = cycle_lengths_from_db
                used_db_history = True
            else:
                return Response(
                    {
                        "error": "Please login and save at least 2 cycles first, or provide cycle lengths manually."
                    },
                    status=status.HTTP_401_UNAUTHORIZED,
                )

        # --------------------------------------------------
        # 2) Validate input
        # --------------------------------------------------
        serializer = CyclePredictionInputSerializer(data=data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data

        cycle_lengths = validated["cycle_lengths"]

        # --------------------------------------------------
        # 3) Auto calculations
        # --------------------------------------------------
        avg_cycle = round(sum(cycle_lengths) / len(cycle_lengths))
        variation = max(cycle_lengths) - min(cycle_lengths)
        cvc = round(np.std(cycle_lengths) / avg_cycle, 2)

        # Cycle status (rule-based)
        if 21 <= avg_cycle <= 35 and variation <= 2:
            cycle_status = "Regular Cycle"
        else:
            cycle_status = "Irregular Cycle"

        # Pattern disruption score
        if variation <= 1:
            disruption = 1
        elif variation <= 3:
            disruption = 3
        elif variation <= 5:
            disruption = 6
        else:
            disruption = 9

        # Inject calculated values for ML
        validated["avg_cycle_length"] = avg_cycle
        validated["cycle_length_variation"] = variation
        validated["cycle_variation_coefficient"] = cvc
        validated["pattern_disruption_score"] = disruption

        # --------------------------------------------------
        # 4) AI prediction
        # --------------------------------------------------
        result = predict_both(validated)

        # --------------------------------------------------
        # 5) Irregularity type (rule-based)
        # --------------------------------------------------
        irregularity_type = None
        if result.get("irregularity_prediction") == "Irregular":
            if avg_cycle >= 90:
                irregularity_type = "Amenorrhea"
            elif avg_cycle < 21:
                irregularity_type = "Polymenorrhea"
            elif avg_cycle > 35:
                irregularity_type = "Oligomenorrhea"
            elif (
                validated.get("avg_bleeding_days", 0) >= 7
                or validated.get("bleeding_volume_score", 0) >= 7
            ):
                irregularity_type = "Menorrhagia"
            elif validated.get("intermenstrual_episodes", 0) > 0:
                irregularity_type = "Intermenstrual Bleeding"

        # --------------------------------------------------
        # 6) Final response
        # --------------------------------------------------
        result.update(
            {
                "cycle_status": cycle_status,
                "avg_cycle_length": avg_cycle,
                "cycle_length_variation": variation,
                "cycle_variation_coefficient": cvc,
                "pattern_disruption_score": disruption,
                "irregularity_type": irregularity_type,
                "history_source": "db" if used_db_history else "user_input",
                "history_used": cycle_lengths,
            }
        )

        return Response(result, status=status.HTTP_200_OK)


# ======================================================
# ✅ Save Cycle History (for AddCycleHistory.jsx)
# ======================================================
class SaveCycleHistoryView(APIView):
    """
    ✅ POST /api/cycles/history/
    Body: { "cycle_lengths": [28, 30, 27] }

    Saves ONLY avg_cycle_length as history records.
    Since Cycle model has many optional fields now,
    this will work without needing prediction fields.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        cycle_lengths = request.data.get("cycle_lengths", None)

        if cycle_lengths is None:
            return Response(
                {"error": "cycle_lengths is required (example: [28, 30])."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not isinstance(cycle_lengths, list):
            return Response(
                {"error": "cycle_lengths must be a list (e.g. [28, 30])"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        cleaned = []
        for x in cycle_lengths:
            try:
                val = int(str(x).strip())
            except Exception:
                continue

            if 15 <= val <= 60:
                cleaned.append(val)

        if len(cleaned) < 2:
            return Response(
                {"error": "Please enter at least 2 valid cycle lengths (15–60 days)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            with transaction.atomic():
                for length in cleaned:
                    Cycle.objects.create(
                        user=request.user,
                        avg_cycle_length=length,
                        # ✅ Don't set prediction fields here (they are optional)
                        # irregularity_prediction=None,
                        # irregularity_probability=None,
                    )

            return Response(
                {"message": "Cycle history saved successfully", "saved_count": len(cleaned)},
                status=status.HTTP_201_CREATED,
            )

        except Exception as e:
            return Response(
                {
                    "error": "Failed to save cycle history.",
                    "detail": str(e),
                    "fix": "Run makemigrations + migrate after updating models.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )


# ======================================================
# Save Cycle API (full cycle save after prediction)
# ======================================================
class SaveCycleView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = SaveCycleSerializer(data=request.data)

        if serializer.is_valid():
            cycle = serializer.save(user=request.user)
            return Response(
                {"message": "Cycle saved successfully", "cycle_id": cycle.id},
                status=status.HTTP_201_CREATED,
            )

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# ======================================================
# Get User Cycles
# ======================================================
class UserCyclesView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        cycles = Cycle.objects.filter(user=request.user).order_by("-created_at")
        serializer = CycleListSerializer(cycles, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


# ======================================================
# Reports
# ======================================================
class ReportsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        cycles = Cycle.objects.filter(user=request.user).order_by("-created_at")
        serializer = CycleReportSerializer(cycles, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


# ======================================================
# Save Symptoms
# ======================================================
class SymptomCreateView(generics.CreateAPIView):
    serializer_class = SymptomSerializer
    permission_classes = [IsAuthenticated]

    def perform_create(self, serializer):
        cycle = serializer.validated_data["cycle"]
        if cycle.user != self.request.user:
            raise PermissionDenied("You cannot add symptoms to another user's cycle")
        serializer.save()


# ======================================================
# Signup
# ======================================================
class SignupView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = SignupSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        # Generate verification token
        uidb64 = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)

        # Build verification URL (Frontend URL)
        verification_url = f"http://localhost:3001/verify-email/{uidb64}/{token}"
        
        # Send Email
        send_mail(
            subject="Verify Your YourFlow Account",
            message=f"Hi {user.username},\n\nPlease click the link below to verify your email address and activate your account:\n\n{verification_url}\n\nThank you!",
            from_email="noreply@yourflow.com",
            recipient_list=[user.email],
            fail_silently=False,
        )

        return Response(
            {"message": "User created. Please check your email to verify your account.", "username": user.username, "email": user.email},
            status=status.HTTP_201_CREATED,
        )


# ======================================================
# Verify Email
# ======================================================
class VerifyEmailView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, uidb64, token):
        try:
            uid = force_str(urlsafe_base64_decode(uidb64))
            user = User.objects.get(pk=uid)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            user = None

        if user is not None and default_token_generator.check_token(user, token):
            user.is_active = True
            user.save()
            return Response({"message": "Email verified successfully. You can now log in."}, status=status.HTTP_200_OK)
        else:
            return Response({"error": "Invalid or expired verification link."}, status=status.HTTP_400_BAD_REQUEST)

