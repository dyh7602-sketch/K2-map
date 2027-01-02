package kr.onjigi.map

import android.Manifest
import android.annotation.SuppressLint
import android.app.*
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.Bundle
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import kr.onjigi.radio.R

/** 근무 중 위치: 온지기 화면이 위치를 찾는 동안만 켜진다. 화면을 꺼도 이어지고, 알림에 늘 보인다 */
class GeoService : Service(), LocationListener {
    private val lm by lazy { getSystemService(LocationManager::class.java) }
    private var best: Location? = null
    override fun onBind(i: Intent?): IBinder? = null

    override fun onStartCommand(i: Intent?, f: Int, id: Int): Int {
        if (i == null || !allowed(this)) { stopSelf(); return START_NOT_STICKY }
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel("geo", "근무 중 위치", NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) })
        val open = PendingIntent.getActivity(this, 0, Intent(this, MapActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        val n = NotificationCompat.Builder(this, "geo").setSmallIcon(R.drawable.ic_note).setContentTitle("위치를 상황실에 보내고 있어요").setContentText("휴식이나 퇴근을 누르면 꺼져요").setContentIntent(open).setOngoing(true).setSilent(true).build()
        try { ServiceCompat.startForeground(this, 7, n, if (Build.VERSION.SDK_INT >= 29) ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION else 0) }
        catch (_: Exception) { stopSelf(); return START_NOT_STICKY }
        listen()
        return START_NOT_STICKY
    }

    @SuppressLint("MissingPermission")
    private fun listen() {
        lm.removeUpdates(this)
        val all = lm.allProviders
        val use = if (Build.VERSION.SDK_INT >= 31 && LocationManager.FUSED_PROVIDER in all) listOf(LocationManager.FUSED_PROVIDER) else listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER).filter { it in all }
        use.forEach { runCatching { lm.requestLocationUpdates(it, 2000, 0f, this, Looper.getMainLooper()) } }
        if (use.isEmpty() || !lm.isLocationEnabled()) sink?.invoke(null)
    }

    override fun onLocationChanged(l: Location) {
        // GPS가 잡히는 동안에는 기지국으로 어림한 자리로 튀지 않는다
        val b = best
        if (b != null && l.provider != b.provider && l.accuracy > b.accuracy * 2 && l.elapsedRealtimeNanos - b.elapsedRealtimeNanos < 10_000_000_000) return
        best = l; sink?.invoke(l)
    }
    override fun onProviderDisabled(p: String) { if (!lm.isLocationEnabled()) sink?.invoke(null) }
    override fun onProviderEnabled(p: String) { }
    @Deprecated("Deprecated in Java") override fun onStatusChanged(p: String?, s: Int, e: Bundle?) { }
    override fun onTaskRemoved(i: Intent?) { stopSelf() }
    override fun onDestroy() { lm.removeUpdates(this); super.onDestroy() }

    private fun LocationManager.isLocationEnabled() = androidx.core.location.LocationManagerCompat.isLocationEnabled(this)

    companion object {
        /** 새 위치를 받는 곳. null은 휴대폰의 위치가 꺼졌다는 뜻 */
        var sink: ((Location?) -> Unit)? = null
        fun allowed(c: Context) = listOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION).any { c.checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED }
    }
}
