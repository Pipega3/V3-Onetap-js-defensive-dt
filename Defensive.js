 
UI.AddSliderInt("DT+ Shift", 1, 14);
UI.AddSliderInt("DT+ Tolerance", 0, 3);
UI.AddSliderInt("DT+ Fakelag", 1, 6);
UI.AddCheckbox("DT+ Enable");
UI.AddCheckbox("DT+ Fakelag Only on DT");
UI.AddCheckbox("DT+ Auto Peek: Enable");
UI.AddSliderFloat("DT+ Auto Peek: Speed Threshold", 0.01, 5.0);  
UI.AddSliderFloat("DT+ Auto Peek: Return Speed", 0.01, 10);  

 
UI.AddSliderFloat("DT+ Fast Release: Ticks", 0.01, 4.0);  

 
var was_charged = false;
var is_returning = false;
var saved_yaw = 0.0;
var last_velocity = 0.0;

var should_release_attack = false;
var release_counter = 0;

 
function can_shift(ticks) {
    var me = Entity.GetLocalPlayer();
    if (!me) return false;

    var wpn = Entity.GetWeapon(me);
    if (!wpn) return false;

    var tickbase = Entity.GetProp(me, "CCSPlayer", "m_nTickBase");
    var curtime = Globals.TickInterval() * (tickbase - ticks);

    var next_attack = Entity.GetProp(me, "CCSPlayer", "m_flNextAttack");
    var weapon_next = Entity.GetProp(wpn, "CBaseCombatWeapon", "m_flNextPrimaryAttack");

    return (curtime >= next_attack && curtime >= weapon_next);
}

 
function get_velocity() {
    var me = Entity.GetLocalPlayer();
    var vel = Entity.GetProp(me, "CBasePlayer", "m_vecVelocity[0]");
    var vel_x = vel[0];
    var vel_y = vel[1];
    return Math.sqrt(vel_x * vel_x + vel_y * vel_y);
}
 
function _TBC_CREATE_MOVE() {
    var enabled = UI.GetValue("Misc", "JAVASCRIPT", "Script items", "DT+ Enable");
    var auto_peek_enabled = UI.GetValue("Misc", "JAVASCRIPT", "Script items", "DT+ Auto Peek: Enable");
    var speed_threshold = UI.GetValue("Misc", "JAVASCRIPT", "Script items", "DT+ Auto Peek: Speed Threshold");
    var return_speed = UI.GetValue("Misc", "JAVASCRIPT", "Script items", "DT+ Auto Peek: Return Speed");
    var fast_release_ticks = UI.GetValue("Misc", "JAVASCRIPT", "Script items", "DT+ Fast Release: Ticks");

    if (!enabled) {
        Exploit.EnableRecharge();
        Cheat.ToggleFakeLag(false);
        is_returning = false;
        should_release_attack = false;
        return;
    }

    var cmd = UserCMD.Get();
    var me = Entity.GetLocalPlayer();

    if (!me || !cmd) return;

    var velocity = get_velocity();
    var buttons = cmd.buttons;
    var is_firing = (buttons & 1) > 0;
    var is_charged = Exploit.GetCharge();

  
    if (velocity > 50 && !is_returning) {
        saved_yaw = cmd.viewangles[1];
    }

    
    Exploit.DisableRecharge();
    if (is_charged !== 1) Exploit.EnableRecharge();

   
    var desired_shift = UI.GetValue("Misc", "JAVASCRIPT", "Script items", "DT+ Shift");
    if (is_charged !== 1 && can_shift(desired_shift)) {
        Exploit.Recharge();
    }

    
    if (is_firing && is_charged === 1 && !should_release_attack) {
        should_release_attack = true;
        release_counter = 0;
    }

    
    if (should_release_attack) {
        release_counter++;

        if (release_counter >= fast_release_ticks) {
            cmd.buttons &= ~1;  
            should_release_attack = false;
        }
    }

     
    if (auto_peek_enabled && !is_returning && !is_firing) {
        if (last_velocity > 100 && velocity < speed_threshold * 50) {
            is_returning = true;
        }
    }

 
    if (is_returning) {
        var target_yaw = saved_yaw + 180;
        if (target_yaw > 180) target_yaw -= 360;
        if (target_yaw < -180) target_yaw += 360;

        var current_yaw = cmd.viewangles[1];
        var yaw_diff = target_yaw - current_yaw;

        while (yaw_diff > 180) yaw_diff -= 360;
        while (yaw_diff < -180) yaw_diff += 360;

        var turn = yaw_diff * (return_speed / 10.0);
        if (Math.abs(yaw_diff) < 1) {
            turn = yaw_diff;
            is_returning = false;
        }

        cmd.viewangles[1] += turn;
        UserCMD.Set(cmd);
    }

    
    if (velocity > 100) {
        is_returning = false;
    }

   
    var tolerance = UI.GetValue("Misc", "JAVASCRIPT", "Script items", "DT+ Tolerance");
    var actual_shift = can_shift(desired_shift) ? desired_shift : 0;
    Exploit.OverrideShift(actual_shift);
    Exploit.OverrideTolerance(tolerance);

    
    var fakelag_choke = UI.GetValue("Misc", "JAVASCRIPT", "Script items", "DT+ Fakelag");
    var fakelag_only_dt = UI.GetValue("Misc", "JAVASCRIPT", "Script items", "DT+ Fakelag Only on DT");
    var in_dt = (is_charged === 1 || actual_shift > 0);

    if (!fakelag_only_dt || (fakelag_only_dt && in_dt)) {
        if (Globals.ChokedCommands() < fakelag_choke) {
            Cheat.ToggleFakeLag(true);
        } else {
            Cheat.ToggleFakeLag(false);
        }
    } else {
        Cheat.ToggleFakeLag(false);
    }

    
    last_velocity = velocity;
    was_charged = (is_charged === 1);
}

 
function _TBC_UNLOAD() {
    Exploit.EnableRecharge();
    Cheat.ToggleFakeLag(false);
}

 
Cheat.RegisterCallback("CreateMove", "_TBC_CREATE_MOVE");
Cheat.RegisterCallback("Unload", "_TBC_UNLOAD");
