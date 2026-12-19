<?php
global $runnerDatabases;
$runnerDatabases = array(
	'conn' => array(
		'connId' => 'conn',
		'connName' => 'Project4.sqlite',
		'dbType' => 6,
		'connStringType' => 'sqlite',
		'connInfo' => array( 
			'' . getabspath('db/Project4.sqlite' ) . '' 
		) 
	),
	'conn1' => array(
		'connId' => 'conn1',
		'connName' => 'myhome_concierge.sqlite',
		'dbType' => 6,
		'connStringType' => 'sqlite',
		'connInfo' => array( 
			'' . getabspath('db/myhome_concierge.sqlite' ) . '' 
		) 
	),
	'conn2' => array(
		'connId' => 'conn2',
		'connName' => 'Project4.sqlite',
		'dbType' => 6,
		'connStringType' => 'sqlite',
		'connInfo' => array( 
			'' . getabspath('db/Project4.sqlite' ) . '' 
		) 
	),
	'conn3' => array(
		'connId' => 'conn3',
		'connName' => 'myhome_bpms_starter.sqlite',
		'dbType' => 6,
		'connStringType' => 'sqlite',
		'connInfo' => array( 
			'' . getabspath('db/myhome_bpms_starter.sqlite' ) . '' 
		) 
	) 
);

global $runnerRestConnections;
$runnerRestConnections = array(
	 
);

?>