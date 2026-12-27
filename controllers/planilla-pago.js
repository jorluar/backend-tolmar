'use strict'
const validator = require('validator')
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Registrar un nuevo planilla de pago--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body
        
        const {fcpn_periodo, frecpago, fctn_id, fcus_id, fechai, fechaf} = params;
        //--Verificar si existe un periodo de pago abierto (generado) del tipo de planilla seleccionado
        mysqlConnection.query("Select * From fc_pago_nomina Where fctn_id="+fctn_id+" and fcpn_estado='Generada' and fcpn_periodo <> "+fcpn_periodo, (err, rowsp)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al consultar planilla de pago!",
                    error: err
                })  
            }
            if(rowsp.length > 0){
                //--Hay planilla sin cerrar--
                return res.status(200).send({
                    status: "Success",
                    type: "Openplani"
                });
            }else{
                //--Verificar si periodo y planilla en post ya se generó
                mysqlConnection.query("Select * From fc_pago_nomina Where fctn_id="+fctn_id+" and fcpn_estado='Generada' and fcpn_periodo = "+fcpn_periodo, (err, rowspg)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al consultar planilla de pago!",
                            error: err
                        })  
                    }
                    if(rowspg.length > 0){
                        //--Ya se genero la planilla en el periodo actual
                        return res.status(200).send({
                            status: "Success",
                            type: "planExists"
                        });
                    }else{
                        //-- No se ha generado la planilla en el periodo actual, se obtienen todos los empleados de la nomina seleccionada
                        mysqlConnection.query("Select fcem_id ide, fcem_salario salario From fc_empleados Where fcem_estado='Habilitado' and fctn_id="+fctn_id, (err, rowsem)=>{
                            if(err){
                                return res.status(500).send({
                                    status: "Error",
                                    message: "Error al consultar planilla de pago!",
                                    error: err
                                })  
                            }
                            if(rowsem.length > 0){
                                const query = `
                                    INSERT INTO fc_pago_nomina (fcpn_periodo, fcpn_fecha, fcpn_total_ingresos, fcpn_total_deducciones, fcpn_estado, fctn_id, fcus_id) VALUES (?, DATE_SUB(NOW(), INTERVAL 6 HOUR), 0, 0, 'Generada', ?, ?);
                                `;
                                mysqlConnection.query(query, [fcpn_periodo, fctn_id, fcus_id], (err, rows)=>{
                                    if(err){
                                        return res.status(500).send({
                                            status: "Error",
                                            message: "Error al registrar planilla de pago!",
                                            error: err
                                        })  
                                    }
                                    //--Registrar detalle de planilla de pago--
                                    let insPago = rows.insertId;
                                    var totingreso=0; 

                                    //--Registrar detalle de planilla de pago--//
                                    rowsem.forEach((detPago) => {
                                        //console.log('detalle: ' + JSON.stringify(detPago))
                                        let idemp = detPago.ide;
                                        let sueldo = detPago.salario;
                                        let vsalario=0;

                                        if(frecpago == 'Semana'){
                                            vsalario = sueldo / 4;
                                        }else if(frecpago == 'Quincena'){
                                            vsalario = sueldo / 2;
                                        }else{
                                            vsalario = sueldo;
                                        }
                                        totingreso+=vsalario;

                                        mysqlConnection.query("INSERT INTO fc_det_pago_nomina (fcdpn_tipo, fcdpn_valor, fcid_transaccion, fcpn_id, fcem_id) VALUES ('Ingreso', ?, 1, ?, ?);", [vsalario, insPago, idemp], (err, rowsd)=>{
                                            if(err){
                                                return res.status(500).send({
                                                    status: "Error",
                                                    message: "Error al registrar detalle de pago de nomina!",
                                                    error: err
                                                }); 
                                            } 
                                            //-verificar si empleado gana comisión
                                            mysqlConnection.query("Select fcec_porcentaje From fc_det_comision_empleados Where fcem_id=? and fcec_estado='Habilitado'", [idemp], (err, rowsc)=>{
                                                if(err){
                                                    return res.status(500).send({
                                                        status: "Error",
                                                        message: "Error al registrar detalle de pago de nomina!",
                                                        error: err
                                                    }); 
                                                } 
                                                let queryc=``;
                                                if(rowsc.length > 0){
                                                    //--Se procede a calcular comisiones ganadas en ventas hasta este momento--
                                                    queryc=`Select SUM(d.fcdv_importe * (c.fcec_porcentaje/100)) t_comi from fc_ventas v Inner Join fc_det_ventas d On v.fcvta_id=d.fcvta_id Inner Join 
                                                    fc_usuarios u On v.fcus_id=u.fcus_id Inner Join fc_empleados e On u.fcem_id=e.fcem_id Inner Join fc_det_comision_empleados c On e.fcem_id = c.fcem_id 
                                                    Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Where DATE(v.fcvta_fecha) between DATE('`+fechai+`') and DATE('`+fechaf+`') And u.fcem_id = `+idemp+` And d.fcpr_id Not In (Select fcpr_id From fc_productos_excluidos);`;
                                                    
                                                    mysqlConnection.query(queryc, (error, rowscv)=>{
                                                        if(error){
                                                            return res.status(500).send({
                                                                status: "Error",
                                                                message: "Error al consultar total comisión de empleado!"
                                                            })  
                                                        }
                                                        if(rowscv.length > 0){
                                                            let totcv = parseFloat(rowscv[0].t_comi);
                                                            totcv = totcv.toFixed(2);

                                                            mysqlConnection.query("INSERT INTO fc_det_pago_nomina (fcdpn_tipo, fcdpn_valor, fcid_transaccion, fcpn_id, fcem_id) VALUES ('Ingreso', ?, 2, ?, ?);", [totcv, insPago, idemp], (err, rowsdc)=>{
                                                                if(err){
                                                                    return res.status(500).send({
                                                                        status: "Error",
                                                                        message: "Error al registrar detalle de pago de nomina!",
                                                                        error: err
                                                                    }); 
                                                                }  
                                                                mysqlConnection.query("Update fc_pago_nomina Set fcpn_total_ingresos=(fcpn_total_ingresos+"+totcv+") Where fcpn_id="+insPago, (err, rowsui)=>{
                                                                    if(err){
                                                                        return res.status(500).send({
                                                                            status: "Error",
                                                                            message: "Error al registrar actualizar el total de ingreso de la nomina!",
                                                                            error: err
                                                                        }); 
                                                                    }      
                                                                });
                                                            });
                                                        }
                                                    });
                                                }
                                            });     
                                        });
                                    });
                                    //--Actualizar el total de ingreso de la nomina
                                    mysqlConnection.query("Update fc_pago_nomina Set fcpn_total_ingresos="+totingreso+" Where fcpn_id="+insPago, (err, rowsd)=>{
                                        if(err){
                                            return res.status(500).send({
                                                status: "Error",
                                                message: "Error al registrar detalle de pago de nomina!",
                                                error: err
                                            }); 
                                        }
                                        return res.status(200).send({
                                            status: "Success",
                                            type: 'Ok',
                                            message: "Se registró el planilla de pago correctamente!"
                                        });      
                                    });       
                                });
                            }else{
                                //--No hay empleados asignados a la nomina seleccionada--
                                return res.status(200).send({
                                    status: "Success",
                                    type: "Emptyemp"
                                });
                            }
                        });
                    }
                });
            }
        });
	},
    saveinde: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body;
        
        const {fcdpn_tipo, fcdpn_valor, fcid_transaccion, fcpn_id, fcem_id} = params;
        console.log('param: ' + JSON.stringify(params))
        const query = `
            INSERT INTO fc_det_pago_nomina (fcdpn_tipo, fcdpn_valor, fcid_transaccion, fcpn_id, fcem_id) VALUES (?, ?, ?, ?, ?);
        `;
        mysqlConnection.query(query, [fcdpn_tipo, fcdpn_valor, fcid_transaccion, fcpn_id, fcem_id], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al registrar detalle de planilla de pago!",
                    error: err
                })  
            }
            //--Actualizar totales generales de la planilla-
            if(fcdpn_tipo == "Ingreso"){
                mysqlConnection.query("Update fc_pago_nomina Set fcpn_total_ingresos=fcpn_total_ingresos+"+fcdpn_valor+" Where fcpn_id="+fcpn_id, (error, rowsui)=>{
                    if(error){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al eliminar detalle de nomina de pago!"
                        })  
                    } 
                    return res.status(200).send({
                        status: "Success",
                        message: "Detalle de planilla registrado correctamente!"
                    });      
                });
            }else{
                mysqlConnection.query("Update fc_pago_nomina Set fcpn_total_deducciones=fcpn_total_deducciones+"+fcdpn_valor+" Where fcpn_id="+fcpn_id, (error, rowsud)=>{
                    if(error){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al eliminar detalle de nomina de pago!"
                        })  
                    }  
                    return res.status(200).send({
                        status: "Success",
                        message: "Detalle de planilla registrado correctamente!"
                    });      
                });
            }     
        });   
    },
    //--Actualización de una planilla de pago en específico--//
    update: (req, res) => {
		//--Recoger datos del planilla de pago
		const params = req.body;
        const detPlanip = params.detPlanilla;

        //--Comprobar si nuevo planilla de pago existe en base de datos--//
        mysqlConnection.query("SELECT * FROM fc_pago_nomina WHERE fcpn_id = "+params.fcpn_id+";", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar planilla de pago específico!"
                })  
            }
            if (rows.length > 0) {
                //-- Si existe --//
                //-- Crear objeto de planilla de pago
                const {fcpn_periodo, fcpn_total_ingresos, fcpn_total_deducciones, fcpn_estado, fcus_id, fcpn_id} = params;
                const query = `
                    UPDATE fc_pago_nomina SET fcpn_periodo=?, fcpn_total_ingresos=?, fcpn_total_deducciones=?, fcpn_estado=?, fcpn_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcpn_usuario_mod=? WHERE fcpn_id=?;
                `;
                //--Actualizar información del planilla de pago--//
                mysqlConnection.query(query, [fcpn_periodo, fcpn_total_ingresos, fcpn_total_deducciones, fcpn_estado, fcus_id, fcpn_id], (err, rows)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al actualizar planilla de pago!",
                            error: err
                        })  
                    }
                    //--Eliminar registros previos
                    mysqlConnection.query("Delete from fc_det_pago_nomina Where fcpn_id="+fcpn_id, (err, rowsdl)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al eliminar detalle de planilla de pago!",
                                error: err
                            })  
                        }
                        //--Registrar detalle de planilla de pago--//
                        detPlanip.forEach((detPago) => {
                            mysqlConnection.query("INSERT INTO fc_det_pago_nomina (fcdpn_tipo, fcdpn_valor, fcid_transaccion, fcpn_id, fcem_id) VALUES (?, ?, ?, ?, ?);", [detPago.tipo, detPago.valor, detPago.idtrans, insPago, detPago.fcem_id], (err, rowsd)=>{
                                if(err){
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al registrar detalle de pago de nomina!",
                                        error: err
                                    }); 
                                }     
                            });
                        });
                        return res.status(200).send({
                            status: "Success",
                            message: "Se actualizó el planilla de pago correctamente!"
                        });
                    });        
                }); 
            }else{
                return res.status(500).send({
                    status: "Empty",
                    message: "el planilla de pago "+params.fcpn_id+" no está registrado!"
                });  
            }
        });
    },
    updateDet: (req, res) => {
		//--Recoger datos del planilla de pago
		const params = req.body;
        const {fcdpn_id, fcdpn_valor} = params;
       
        const query = `
            UPDATE fc_det_pago_nomina SET fcdpn_valor=? WHERE fcdpn_id=?;
        `;
        //--Actualizar información del detalle de planilla de pago--//
        mysqlConnection.query(query, [fcdpn_valor, fcdpn_id], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al actualizar detalle de planilla de pago!",
                    error: err
                })  
            }
            return res.status(200).send({
                status: "Success",
                message: "Se actualizó el detalle de la planilla de pago correctamente!"
            });
        });     
    },
    //--Información de una planilla de pago específico--//
    show: (req, res) => { 
        let idplan = req.params.id;

		mysqlConnection.query("SELECT p.*, d.*, case when d.fcdpn_tipo = 'Ingreso' then i.fcti_nombre else c.fctd_nombre end transaccion, t.fctn_nombre nomina, e.fcem_nombre_completo nempleado FROM fc_pago_nomina p inner join fc_det_pago_nomina d On p.fcpn_id=d.fcpn_id left join fc_tipo_ingreso i On i.fcti_id=d.fcid_transaccion left join fc_tipo_deduccion c on c.fctd_id=d.fcid_transaccion inner join fc_tipo_nomina t On p.fctn_id=t.fctn_id inner join fc_empleados e On e.fcem_id=d.fcem_id Where p.fcpn_id="+idplan+" Order By e.fcem_nombre_completo, d.fcdpn_tipo;", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar planilla de pago!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    payroll: rows
                });
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty",
                    payroll: rows
                });
            }   
        })
    },
    //--Información de los ingresos de un empleado en una planilla de pago específico--//
    showinem: (req, res) => { 
        let idplan = req.params.id;
        let idem = req.params.ide;

		mysqlConnection.query("SELECT d.fcdpn_id id, d.fcdpn_valor valor, i.fcti_nombre ningreso FROM fc_det_pago_nomina d inner join fc_tipo_ingreso i On i.fcti_id=d.fcid_transaccion Where d.fcdpn_tipo='Ingreso' and d.fcpn_id="+idplan+" and d.fcem_id="+idem, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar ingresos de un empleado en una planilla de pago!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                payroll: rows
            });        
        })
    },
    //--Información de las deducciones de un empleado en una planilla de pago específico--//
    showdem: (req, res) => { 
        let idplan = req.params.id;
        let idem = req.params.ide;

		mysqlConnection.query("SELECT d.fcdpn_id id, d.fcdpn_valor valor, e.fctd_nombre ndeduc FROM fc_det_pago_nomina d inner join fc_tipo_deduccion e On e.fctd_id=d.fcid_transaccion Where d.fcdpn_tipo='Deducción' and d.fcpn_id="+idplan+" and d.fcem_id="+idem, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar deducciones de un empleado en una planilla de pago!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                payroll: rows
            });        
        })
    },
    //--Información de todas las planilla de pago registradas--//
    showg: (req, res) => {
		mysqlConnection.query("SELECT * FROM fc_pago_nomina p Inner Join fc_tipo_nomina t On p.fctn_id=t.fctn_id Order BY p.fcpn_id desc limit 20000;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar planilla de pago!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    payroll: rows
                });
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }        
        })
    },
    //--Información de todas los tipos de planilla de pago habilitadas--//
    showtp: (req, res) => {
		mysqlConnection.query("SELECT fctn_id id, fctn_nombre nombre, fctn_frec_pago fpago FROM fc_tipo_nomina Where fctn_estado='Habilitado' Order BY fctn_nombre;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar tipos de planilla de pago!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                tpayroll: rows
            });        
        })
    },
    //--Información de todas planilla de pago generadas--//
    showph: (req, res) => {
		mysqlConnection.query("SELECT p.fcpn_id id, p.fctn_id, concat(t.fctn_nombre,'-',p.fcpn_periodo) nombre FROM fc_pago_nomina p Inner Join fc_tipo_nomina t On p.fctn_id=t.fctn_id Where p.fcpn_estado='Generada' Order BY t.fctn_nombre;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar nominas de pago generadas!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    payroll: rows
                });
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }        
        });
    },
    //--Cerrar planilla específica--//
    closep: (req, res) => {
        let idpla = req.params.id;

		mysqlConnection.query("Update fc_pago_nomina Set fcpn_estado='Cerrada' Where fcpn_id="+idpla, (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al cerrar nominas de pago!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                message: "Planilla cerrada correctamente!"
            });      
        });
    },
    delDet: (req, res) => { 
        let idet = req.params.id;
        
        mysqlConnection.query("Select fcpn_id id, fcdpn_tipo tipo, fcdpn_valor valor From fc_det_pago_nomina Where fcdpn_id="+idet, (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al consultar detalle de nomina de pago!"
                })  
            } 
            let vidn = rows[0].id;
            let vtipo = rows[0].tipo;
            let dvalor = rows[0].valor;

            mysqlConnection.query("Delete From fc_det_pago_nomina Where fcdpn_id="+idet, (error, rowsd)=>{
                if(error){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al eliminar detalle de nominas de pago!"
                    })  
                }
                if(vtipo == "Ingreso"){
                    mysqlConnection.query("Update fc_pago_nomina Set fcpn_total_ingresos=fcpn_total_ingresos-"+dvalor+" Where fcpn_id="+vidn, (error, rows)=>{
                        if(error){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al eliminar detalle de nomina de pago!"
                            })  
                        }  
                        return res.status(200).send({
                            status: "Success",
                            message: "Detalle de planilla eliminado correctamente!"
                        });      
                    });
                }else{
                    mysqlConnection.query("Update fc_pago_nomina Set fcpn_total_deducciones=fcpn_total_deducciones-"+dvalor+" Where fcpn_id="+vidn, (error, rows)=>{
                        if(error){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al eliminar detalle de nomina de pago!"
                            })  
                        }  
                        return res.status(200).send({
                            status: "Success",
                            message: "Detalle de planilla eliminado correctamente!"
                        });      
                    });
                }
            });  
        });
    },
    /** Resumen de pago de empleados por planilla */
    detPlani: (req, res) => { 
        let idplan = req.params.id;
        
        mysqlConnection.query("Select c1.Ingresos, c1.Deducciones, (Select fcem_nombre_completo From fc_empleados Where fcem_id=c1.fcem_id) Empleado, c1.fcem_id idem From (Select case when fcdpn_tipo='Ingreso' then IFNULL(sum(fcdpn_valor),0) else 0 end 'Ingresos', case when fcdpn_tipo='Deducción' then IFNULL(sum(fcdpn_valor),0) else 0 end 'Deducciones', fcem_id From fc_det_pago_nomina Where fcpn_id="+idplan+" Group By fcem_id, fcdpn_tipo Order by fcem_id, fcdpn_tipo) c1 Order by c1.fcem_id", (error, rows)=>{
        if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al consultar detalle de nomina de pago!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    payroll: rows
                }); 
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }
        });
    },
    /** Detalle de voucher de pago de empleado específico*/
    detVou: (req, res) => { 
        let idplan = req.params.id;
        let idemp = req.params.ide;
        
        mysqlConnection.query("Select d.fcdpn_id id, d.fcdpn_tipo tipo, d.fcdpn_valor valor, e.fcem_nombre_completo empleado, case when d.fcdpn_tipo = 'Ingreso' then i.fcti_nombre else c.fctd_nombre end transac From fc_det_pago_nomina d inner join fc_empleados e On e.fcem_id=d.fcem_id left join fc_tipo_ingreso i On i.fcti_id=d.fcid_transaccion left join fc_tipo_deduccion c on c.fctd_id=d.fcid_transaccion Where d.fcpn_id="+idplan+" and d.fcem_id="+idemp+" Order by d.fcdpn_tipo;", (error, rows)=>{
        if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al consultar detalle de nomina de pago!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    payroll: rows
                }); 
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }
        });
    }
}

module.exports = controller;